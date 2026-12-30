import {
  checkoutDestination,
  readCheckoutResume,
  resolveCheckoutNext,
  saveCheckoutResume,
  withCheckoutNext,
} from "../routes/checkoutResume.ts";
import { warmHangautServer } from "../utils/warmup";

const API_BASE_URL =
  (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL ?? "";

export interface CountryOption {
  code: string;
  name: string;
  dialCode: string;
  minLength?: number;
  maxLength?: number;
}

export interface ApiError extends Error {
  data?: {
    message?: string | string[];
    error?: string;
    [key: string]: unknown;
  };
  status?: number;
}

export interface ApiUser {
  id: number;
  email: string;
  first_name?: string;
  last_name?: string;
  phone_number?: string | null;
  date_of_birth?: string | null;
  residential_address?: string | null;
  country_of_residence?: string | null;
  kyc_completed?: boolean;
  has_pin: boolean;
  email_verified?: boolean;
  is_restricted?: boolean;
  restriction_reason?: string | null;
  created_at?: string;
}

export interface ApiAccount {
  id: number;
  account_number: string;
  account_name: string;
  currency: string;
  symbol: string;
  balance: number;
  locked_balance?: number;
  withdrawable_balance?: number;
  next_release_at?: string | null;
  is_restricted?: boolean;
  restriction_reason?: string | null;
  formatted_balance?: string;
}

export interface AuthResponse {
  message: string;
  token: string;
  email_sent?: boolean;
  otp_message?: string;
  user: ApiUser;
  accounts: ApiAccount[];
}

export interface CheckoutPayload {
  amount: number;
  currency: string;
  order_id: string;
  narration?: string;
  pin?: string;
}

export interface CheckoutResponse {
  success: boolean;
  message: string;
  reference: string;
  order_id: string;
  amount: number;
  currency: string;
  new_balance: number;
}

export interface ApiBeneficiary {
  id: number;
  user_id: number;
  recipient_user_id: number;
  recipient_account_number: string;
  recipient_name: string;
  recipient_email?: string | null;
  currency: string;
  nickname?: string | null;
  created_at: string;
}

export interface CheckoutQuote {
  currency: string;
  rate: number;
  amount_minor: number;
}

export interface CheckoutItem {
  name: string;
  quantity: number;
}

export interface CheckoutSession {
  id: string;
  merchant_slug: string;
  merchant?: string;
  merchant_order_id: string;
  usd_amount_minor: number;
  description: string;
  items: CheckoutItem[];
  quotes: CheckoutQuote[];
  balances?: ApiAccount[];
  status: "pending" | "paid" | "expired" | "cancelled" | "refunded";
  expires_at: string;
  success_url: string;
  cancel_url: string;
  paid_currency?: string | null;
  paid_amount_minor?: number | null;
  payment_reference: string | null;
  paid_at?: string | null;
  checkout_url?: string;
}

class ApiService {
  private token: string | null = null;

  constructor() {
    this.token =
      typeof localStorage !== "undefined"
        ? localStorage.getItem("pedxo_auth_token")
        : null;
  }

  setToken(token: string | null) {
    this.token = token;
    if (typeof localStorage === "undefined") return;
    if (token) {
      localStorage.setItem("pedxo_auth_token", token);
    } else {
      localStorage.removeItem("pedxo_auth_token");
    }
  }

  getToken(): string | null {
    if (!this.token && typeof localStorage !== "undefined") {
      this.token = localStorage.getItem("pedxo_auth_token");
    }
    return this.token;
  }

  logout() {
    this.token = null;
    if (typeof localStorage === "undefined") return;
    localStorage.removeItem("pedxo_auth_token");
    localStorage.removeItem("pedxo-auth-storage");
    localStorage.removeItem("pedxo-dashboard-storage");
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    
    const token = this.getToken();

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (
        response.status === 401 &&
        !endpoint.includes("/sexyyo/auth/login") &&
        !endpoint.includes("/sexyyo/auth/register")
      ) {
        this.logout();
        if (typeof window !== "undefined") {
          const path = window.location.pathname;
          if (path.startsWith("/checkout")) {
            const checkout = checkoutDestination(window.location.search);
            if (checkout) {
              saveCheckoutResume(checkout);
            }
            window.location.replace(withCheckoutNext("/sign-in", checkout));
          } else if (
            path.startsWith("/otp-verify-email") ||
            path.startsWith("/create-transaction-pin") ||
            path.startsWith("/confirm-pin")
          ) {
            const nextParam = new URLSearchParams(window.location.search).get(
              "next"
            );
            const nextDest =
              resolveCheckoutNext(nextParam) ?? readCheckoutResume();
            if (nextDest) {
              saveCheckoutResume(nextDest);
            }
            window.location.replace(withCheckoutNext("/sign-in", nextDest));
          } else if (path.startsWith("/dashboard")) {
            window.location.replace("/sign-in");
          }
        }
      }
      const errorMessage =
        data.message || data.error || `HTTP error! status: ${response.status}`;
      const err: ApiError = new Error(
        Array.isArray(errorMessage) ? errorMessage[0] : errorMessage
      );
      err.data = data;
      err.status = response.status;
      throw err;
    }

    return data as T;
  }

  // --- Auth APIs ---

  async register(payload: {
    email: string;
    password: string;
    first_name?: string;
    last_name?: string;
    transaction_pin?: string;
  }): Promise<AuthResponse> {
    const res = await this.request<AuthResponse>("/sexyyo/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (res.token) {
      this.setToken(res.token);
    }
    return res;
  }

  async login(payload: {
    email: string;
    password: string;
  }): Promise<AuthResponse> {
    warmHangautServer(true);
    const res = await this.request<AuthResponse>("/sexyyo/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (res.token) {
      this.setToken(res.token);
    }
    return res;
  }

  async getMe(): Promise<{ user: ApiUser; accounts: ApiAccount[] }> {
    warmHangautServer();
    return this.request<{ user: ApiUser; accounts: ApiAccount[] }>(
      "/sexyyo/auth/me"
    );
  }

  async setPin(pin: string, currentPin?: string): Promise<{ success: boolean; message: string }> {
    const result = await this.request<{ success: boolean; message: string }>(
      "/sexyyo/auth/pin",
      {
        method: "POST",
        body: JSON.stringify({ pin, ...(currentPin ? { current_pin: currentPin } : {}) }),
      }
    );
    if (result.success !== true) {
      throw new Error(result.message || "Failed to save transaction PIN.");
    }
    return result;
  }

  async sendOtp(
    email: string
  ): Promise<{ success: boolean; message: string; email_sent?: boolean }> {
    return this.request<{ success: boolean; message: string; email_sent?: boolean }>(
      "/sexyyo/auth/send-otp",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      }
    );
  }

  async verifyOtp(
    email: string,
    otp: string
  ): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(
      "/sexyyo/auth/verify-otp",
      {
        method: "POST",
        body: JSON.stringify({ email, otp }),
      }
    );
  }

  async forgotPassword(
    email: string
  ): Promise<{ success: boolean; message: string; email_sent?: boolean }> {
    return this.request<{ success: boolean; message: string; email_sent?: boolean }>(
      "/sexyyo/auth/forgot-password",
      {
        method: "POST",
        body: JSON.stringify({ email }),
      }
    );
  }

  async resetPassword(
    email: string,
    otp: string,
    new_password: string
  ): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(
      "/sexyyo/auth/reset-password",
      {
        method: "POST",
        body: JSON.stringify({ email, otp, new_password }),
      }
    );
  }

  // --- Wallet APIs ---

  async getBalances(): Promise<ApiAccount[]> {
    return this.request<ApiAccount[]>("/sexyyo/wallet/balances");
  }

  async getDepositInfo(currency = "USD"): Promise<any> {
    return this.request<any>(
      `/sexyyo/wallet/deposit-info?currency=${encodeURIComponent(currency)}`
    );
  }

  // --- Transaction & Checkout APIs ---

  async getCheckoutSession(id: string): Promise<CheckoutSession> {
    return this.request<CheckoutSession>(
      `/sexyyo/checkout/sessions/${encodeURIComponent(id)}`
    );
  }

  async payCheckoutSession(
    id: string,
    currency: string,
    pin: string
  ): Promise<CheckoutSession> {
    return this.request<CheckoutSession>(
      `/sexyyo/checkout/sessions/${encodeURIComponent(id)}/pay`,
      {
        method: "POST",
        body: JSON.stringify({ currency, pin }),
      }
    );
  }

  async cancelCheckoutSession(id: string): Promise<CheckoutSession> {
    return this.request<CheckoutSession>(
      `/sexyyo/checkout/sessions/${encodeURIComponent(id)}/cancel`,
      {
        method: "POST",
      }
    );
  }

  async checkout(payload: CheckoutPayload): Promise<CheckoutResponse> {
    return this.request<CheckoutResponse>("/sexyyo/transaction/checkout", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async getTransactionHistory(limit = 20, offset = 0): Promise<any> {
    return this.request<any>(
      `/sexyyo/transaction/history?limit=${limit}&offset=${offset}`
    );
  }

  async transfer(payload: {
    recipient_account_number: string;
    amount: number;
    currency: string;
    narration?: string;
    pin?: string;
  }): Promise<any> {
    return this.request<any>("/sexyyo/transaction/transfer", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async withdraw(payload: {
    currency: string;
    amount: number;
    destination_type: "bank" | "crypto";
    destination_account: string;
    bank_name?: string;
    bank_code?: string;
    account_name?: string;
    routing_number?: string;
    crypto_network?: string;
    narration?: string;
    pin?: string;
  }): Promise<any> {
    return this.request<any>("/sexyyo/transaction/withdraw", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async getNigerianBanks(): Promise<{ banks: NigerianBank[] }> {
    return this.request<{ banks: NigerianBank[] }>("/sexyyo/transaction/banks/ng");
  }

  async resolveNigerianBankAccount(
    accountNumber: string,
    bankCode: string
  ): Promise<NigerianBankResolveResponse> {
    const params = new URLSearchParams({
      account_number: accountNumber,
      bank_code: bankCode,
    });
    return this.request<NigerianBankResolveResponse>(
      `/sexyyo/transaction/banks/ng/resolve?${params.toString()}`
    );
  }

  async lookupRecipient(query: string, currency: string): Promise<any> {
    return this.request<any>(
      `/sexyyo/transaction/lookup-recipient?query=${encodeURIComponent(
        query
      )}&currency=${encodeURIComponent(currency)}`
    );
  }

  async getBeneficiaries(currency?: string): Promise<ApiBeneficiary[]> {
    const qs = currency ? `?currency=${encodeURIComponent(currency)}` : "";
    return this.request<ApiBeneficiary[]>(`/sexyyo/transaction/beneficiaries${qs}`);
  }

  async saveBeneficiary(payload: {
    recipient_query: string;
    currency: string;
    nickname?: string;
  }): Promise<ApiBeneficiary> {
    return this.request<ApiBeneficiary>("/sexyyo/transaction/beneficiaries", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async deleteBeneficiary(id: number): Promise<{ success: boolean; id: number }> {
    return this.request<{ success: boolean; id: number }>(
      `/sexyyo/transaction/beneficiaries/${id}`,
      { method: "DELETE" }
    );
  }

  async depositTopUp(payload: {
    account_number: string;
    amount: number;
    currency: string;
    reference?: string;
    narration?: string;
  }): Promise<any> {
    return this.request<any>("/sexyyo/transaction/deposit-topup", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async getDeveloperMerchants(): Promise<ApiDeveloperMerchant[]> {
    return this.request<ApiDeveloperMerchant[]>("/sexyyo/developers/merchants");
  }

  async registerDeveloperMerchant(payload: {
    name: string;
    slug?: string;
    webhook_url?: string;
    return_origins: string[];
  }): Promise<{
    merchant: ApiDeveloperMerchant;
    credentials: ApiMerchantCredentials;
  }> {
    return this.request("/sexyyo/developers/merchants", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async updateDeveloperMerchant(
    slug: string,
    payload: {
      name?: string;
      webhook_url?: string;
      return_origins?: string[];
    }
  ): Promise<ApiDeveloperMerchant> {
    return this.request<ApiDeveloperMerchant>(
      `/sexyyo/developers/merchants/${encodeURIComponent(slug)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );
  }

  async rotateDeveloperMerchantKeys(
    slug: string,
    payload: { rotate_api_key?: boolean; rotate_webhook_secret?: boolean } = {
      rotate_api_key: true,
      rotate_webhook_secret: true,
    }
  ): Promise<{ slug: string; api_key?: string; webhook_secret?: string }> {
    return this.request(
      `/sexyyo/developers/merchants/${encodeURIComponent(slug)}/rotate-keys`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      }
    );
  }

  async getDeveloperMerchantSessions(
    slug: string
  ): Promise<ApiDeveloperCheckoutSession[]> {
    return this.request<ApiDeveloperCheckoutSession[]>(
      `/sexyyo/developers/merchants/${encodeURIComponent(slug)}/sessions`
    );
  }

  async getDeveloperMerchantWebhooks(
    slug: string
  ): Promise<ApiDeveloperWebhookLog[]> {
    return this.request<ApiDeveloperWebhookLog[]>(
      `/sexyyo/developers/merchants/${encodeURIComponent(slug)}/webhooks`
    );
  }

  async getCountries(): Promise<{ countries: CountryOption[] }> {
    return this.request<{ countries: CountryOption[] }>(
      "/sexyyo/auth/countries"
    );
  }

  async updateProfile(payload: {
    first_name?: string;
    last_name?: string;
    phone_number?: string;
    date_of_birth?: string;
    residential_address?: string;
    country_of_residence?: string;
  }): Promise<{ message: string; user: ApiUser }> {
    return this.request<{ message: string; user: ApiUser }>(
      "/sexyyo/auth/profile",
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      }
    );
  }

  async getFxRates(): Promise<FxRatesResponse> {
    return this.request<FxRatesResponse>("/sexyyo/transaction/fx/rates");
  }

  async createFxQuote(payload: {
    from_currency: FxCurrency;
    to_currency: FxCurrency;
    amount: number;
  }): Promise<FxQuoteResponse> {
    return this.request<FxQuoteResponse>("/sexyyo/transaction/fx/quote", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async executeFxConversion(payload: {
    quote_id: string;
    pin: string;
  }): Promise<FxConversionResponse> {
    return this.request<FxConversionResponse>("/sexyyo/transaction/fx/convert", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }
}

export interface NigerianBank {
  name: string;
  code: string;
  slug: string;
}

export interface NigerianBankResolveResponse {
  resolved: boolean;
  account_number: string;
  account_name?: string;
  bank_code: string;
  bank_name?: string;
  provider?: string;
  requires_manual_name?: boolean;
  message?: string;
}

export type FxCurrency = "USD" | "NGN" | "GBP" | "EUR" | "USDT" | "USDC";

export interface FxRatesResponse {
  usd_rates: Record<FxCurrency, number>;
  conversion_rates: Record<string, Record<string, number>>;
  updated_at: string;
  quote_ttl_seconds: number;
}

export interface FxQuoteResponse {
  quote_id: string;
  from_currency: string;
  to_currency: string;
  from_amount: number;
  to_amount: number;
  rate: number;
  expires_at: string;
  valid_for_seconds: number;
}

export interface FxConversionResponse {
  success: boolean;
  message: string;
  reference: string;
  from_currency: string;
  to_currency: string;
  from_amount: number;
  to_amount: number;
  rate: number;
  new_from_balance: number;
  new_to_balance: number;
}

export interface ApiDeveloperMerchant {
  slug: string;
  name: string;
  webhook_url: string;
  return_origins: string[];
  api_key_prefix: string;
  webhook_secret_preview: string;
  stats: {
    total_sessions: number;
    paid_sessions: number;
    total_paid_usd_minor: number;
  };
}

export interface ApiMerchantCredentials {
  api_key: string;
  webhook_secret: string;
}

export interface ApiDeveloperCheckoutSession {
  id: string;
  merchant_slug: string;
  merchant_order_id: string;
  usd_amount_minor: number;
  description: string;
  status: string;
  expires_at: string;
  paid_currency?: string | null;
  paid_amount_minor?: number | null;
  payment_reference?: string | null;
  paid_at?: string | null;
  split_recipient_email?: string | null;
  platform_fee_bps?: number | null;
}

export interface ApiDeveloperWebhookLog {
  id: string;
  type: string;
  session_id: string;
  attempts: number;
  delivered: boolean;
  next_attempt_at: string | null;
}

export const api = new ApiService();

export interface AdminProfile {
  id: number;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  last_login_at?: string | null;
  created_at?: string;
}

class AdminApiService {
  private tokenKey = "pedxo_admin_token";

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  setToken(token: string | null) {
    if (token) {
      localStorage.setItem(this.tokenKey, token);
    } else {
      localStorage.removeItem(this.tokenKey);
    }
  }

  logout() {
    localStorage.removeItem(this.tokenKey);
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const url = `${API_BASE_URL}${endpoint}`;
    const token = this.getToken();
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      ...(options.headers as Record<string, string>),
    };
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    const response = await fetch(url, { ...options, headers });
    const text = await response.text();
    let data: any = {};
    try {
      data = text ? JSON.parse(text) : {};
    } catch {
      data = { message: text };
    }

    if (!response.ok) {
      if (response.status === 401 && !endpoint.includes("/auth/login")) {
        this.logout();
      }
      const msg = Array.isArray(data?.message)
        ? data.message[0]
        : data?.message || "Admin request failed";
      throw new Error(msg);
    }

    return data as T;
  }

  async login(email: string, password: string): Promise<{ token: string; admin: AdminProfile }> {
    const res = await this.request<{ token: string; admin: AdminProfile }>(
      "/sexyyo/admin/auth/login",
      {
        method: "POST",
        body: JSON.stringify({ email, password }),
      }
    );
    if (res.token) {
      this.setToken(res.token);
    }
    return res;
  }

  async getMe(): Promise<{ admin: AdminProfile }> {
    return this.request<{ admin: AdminProfile }>("/sexyyo/admin/auth/me");
  }

  async listUsers(search = "", limit = 50, offset = 0): Promise<{ total: number; items: any[] }> {
    const params = new URLSearchParams({
      search,
      limit: String(limit),
      offset: String(offset),
    });
    return this.request(`/sexyyo/admin/users?${params.toString()}`);
  }

  async restrictUser(userId: number, is_restricted: boolean, reason?: string): Promise<any> {
    return this.request(`/sexyyo/admin/users/${userId}/restrict`, {
      method: "PATCH",
      body: JSON.stringify({ is_restricted, reason }),
    });
  }

  async restrictWallet(accountId: number, is_restricted: boolean, reason?: string): Promise<any> {
    return this.request(`/sexyyo/admin/wallets/${accountId}/restrict`, {
      method: "PATCH",
      body: JSON.stringify({ is_restricted, reason }),
    });
  }

  async topUpWallet(payload: {
    account_number: string;
    currency: string;
    amount: number;
    narration?: string;
  }): Promise<any> {
    return this.request("/sexyyo/admin/wallets/topup", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async listTransactions(limit = 50, offset = 0): Promise<{ total: number; items: any[] }> {
    return this.request(`/sexyyo/admin/transactions?limit=${limit}&offset=${offset}`);
  }

  async refundTransaction(
    transactionId: number,
    payload: { confirmed: boolean; reason?: string }
  ): Promise<any> {
    return this.request(`/sexyyo/admin/transactions/${transactionId}/refund`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async directRefund(payload: {
    from_account_number: string;
    to_account_number: string;
    currency: string;
    amount: number;
    confirmed: boolean;
    reason?: string;
  }): Promise<any> {
    return this.request("/sexyyo/admin/refunds", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }
}

export const adminApi = new AdminApiService();
