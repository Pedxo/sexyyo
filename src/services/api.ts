const API_BASE_URL =
  import.meta.env.VITE_API_URL;

export interface ApiUser {
  id: number;
  email: string;
  first_name?: string;
  last_name?: string;
  has_pin: boolean;
  email_verified?: boolean;
  created_at?: string;
}

export interface ApiAccount {
  id: number;
  account_number: string;
  account_name: string;
  currency: string;
  symbol: string;
  balance: number;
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

export interface CheckoutSession {
  id: string;
  merchant?: string;
  merchant_order_id: string;
  description: string;
  items: { name: string; quantity: number }[];
  usd_amount_minor: number;
  quotes: { currency: string; rate: number; amount_minor: number }[];
  balances?: ApiAccount[];
  status: 'pending' | 'paid' | 'expired' | 'cancelled' | 'refunded';
  expires_at: string;
  success_url: string;
  cancel_url: string;
  payment_reference: string | null;
}

class ApiService {
  private token: string | null = null;

  constructor() {
    this.token = localStorage.getItem("pedxo_auth_token");
  }

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem("pedxo_auth_token", token);
    } else {
      localStorage.removeItem("pedxo_auth_token");
    }
  }

  getToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem("pedxo_auth_token");
    }
    return this.token;
  }

  logout() {
    this.token = null;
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
        if (
          typeof window !== "undefined" &&
          (window.location.pathname.startsWith("/dashboard") ||
            window.location.pathname.startsWith("/checkout"))
        ) {
          const next = window.location.pathname === "/checkout" ? `${window.location.pathname}${window.location.search}` : null;
          window.location.replace(next ? `/sign-in?next=${encodeURIComponent(next)}` : "/sign-in");
        }
      }
      const errorMessage =
        data.message || data.error || `HTTP error! status: ${response.status}`;
      const err = new Error(
        Array.isArray(errorMessage) ? errorMessage[0] : errorMessage
      );
      (err as any).data = data;
      (err as any).status = response.status;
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
    return this.request<{ user: ApiUser; accounts: ApiAccount[] }>(
      "/sexyyo/auth/me"
    );
  }

  async setPin(pin: string, currentPin?: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(
      "/sexyyo/auth/pin",
      {
        method: "POST",
        body: JSON.stringify({ pin, current_pin: currentPin }),
      }
    );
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
    return this.request<CheckoutSession>(`/sexyyo/checkout/sessions/${encodeURIComponent(id)}`);
  }

  async payCheckoutSession(id: string, currency: string, pin: string): Promise<CheckoutSession> {
    return this.request<CheckoutSession>(`/sexyyo/checkout/sessions/${encodeURIComponent(id)}/pay`, {
      method: "POST",
      body: JSON.stringify({ currency, pin }),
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
    crypto_network?: string;
    narration?: string;
    pin?: string;
  }): Promise<any> {
    return this.request<any>("/sexyyo/transaction/withdraw", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async lookupRecipient(query: string, currency: string): Promise<any> {
    return this.request<any>(
      `/sexyyo/transaction/lookup-recipient?query=${encodeURIComponent(
        query
      )}&currency=${encodeURIComponent(currency)}`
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
}

export const api = new ApiService();
