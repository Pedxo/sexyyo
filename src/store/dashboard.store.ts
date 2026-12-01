import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import type {
  DashboardActivity,
  WalletBalance,
} from '../types/dashboard'

import {
  dashboardCurrencies,
  type CurrencyCode,
} from '../constants/currencies'
import { api, type ApiUser } from '../services/api'

interface DashboardStore {
  user: ApiUser | null
  displayName: string
  selectedCurrency: CurrencyCode
  balances: WalletBalance[]
  activities: DashboardActivity[]
  searchQuery: string
  isBalanceVisible: boolean
  isLoading: boolean
  error: string | null
  emptyWalletCurrency: CurrencyCode | null

  setSelectedCurrency: (currency: CurrencyCode) => void
  toggleBalanceVisibility: () => void
  setSearchQuery: (query: string) => void
  setEmptyWalletCurrency: (currency: CurrencyCode | null) => void
  startLoading: () => void
  finishLoading: () => void
  fetchDashboardData: () => Promise<void>
  getBalance: (currency: CurrencyCode) => WalletBalance | undefined
}

function mapTransactionToActivity(item: any): DashboardActivity {
  const rawType = (item.type || '').toUpperCase()
  const descLower = (item.description || '').toLowerCase()
  const type: DashboardActivity['type'] =
    rawType === 'DEPOSIT'
      ? 'deposit'
      : Boolean(item.checkout) || descLower.includes('checkout')
      ? 'service'
      : 'transfer'

  const rawStatus = (item.status || 'SUCCESSFUL').toUpperCase()
  const status: DashboardActivity['status'] =
    rawStatus === 'FAILED'
      ? 'failed'
      : rawStatus === 'PENDING'
      ? 'pending'
      : 'completed'

  const currency = (
    dashboardCurrencies.includes(item.currency) ? item.currency : 'NGN'
  ) as CurrencyCode

  const dateLabel = item.created_at
    ? new Date(item.created_at).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })
    : ''

  return {
    id: String(item.id || item.payment_ref),
    type,
    title:
      type === 'deposit'
        ? 'Deposit'
        : type === 'service'
        ? 'Pedxo Checkout'
        : 'Transfer',
    description:
      item.narration ||
      item.description ||
      item.recipient_name ||
      item.payment_ref ||
      'Transaction',
    amount: Math.abs(Number(item.amount || 0)),
    currency,
    status,
    dateLabel,
    icon: type === 'deposit' ? 'deposit' : 'transfer',
  }
}

export const useDashboardStore = create<DashboardStore>()(
  persist(
    (set, get) => ({
      user: null,
      displayName: '',
      selectedCurrency: 'NGN',
      isBalanceVisible: true,
      isLoading: true,
      error: null,
      searchQuery: '',
      emptyWalletCurrency: null,
      balances: [],
      activities: [],

      setSelectedCurrency: (currency) => {
        set({
          selectedCurrency: currency,
          emptyWalletCurrency: null,
        })
      },

      toggleBalanceVisibility: () => {
        set((state) => ({
          isBalanceVisible: !state.isBalanceVisible,
        }))
      },

      setSearchQuery: (query) => {
        set({ searchQuery: query })
      },

      setEmptyWalletCurrency: (currency) => {
        set({ emptyWalletCurrency: currency })
      },

      startLoading: () => {
        set({ isLoading: true, error: null })
      },

      finishLoading: () => {
        set({ isLoading: false })
      },

      fetchDashboardData: async () => {
        set({ isLoading: true, error: null })
        try {
          const [meRes, balancesRes, historyRes] = await Promise.all([
            api.getMe(),
            api.getBalances(),
            api.getTransactionHistory(20, 0),
          ])

          const user = meRes?.user || null
          const displayName =
            user?.first_name?.trim() ||
            user?.email?.split('@')[0] ||
            'User'

          const balances: WalletBalance[] = Array.isArray(balancesRes)
            ? balancesRes.map((acc) => ({
                currency: acc.currency as CurrencyCode,
                balance: Number(acc.balance || 0),
                ledgerBalance: Number(acc.balance || 0),
                pendingBalance: 0,
                monthlyChange: 0,
              }))
            : []

          const activities: DashboardActivity[] = Array.isArray(historyRes?.items)
            ? historyRes.items.map(mapTransactionToActivity)
            : []

          set({
            user,
            displayName,
            balances,
            activities,
            isLoading: false,
            error: null,
          })
        } catch (err: any) {
          set({
            isLoading: false,
            error: err?.message || 'Could not load dashboard data.',
          })
        }
      },

      getBalance: (currency) => {
        return get().balances.find((item) => item.currency === currency)
      },
    }),
    {
      name: 'pedxo-dashboard-storage',
      partialize: (state) => ({
        selectedCurrency: state.selectedCurrency,
        isBalanceVisible: state.isBalanceVisible,
      }),
    },
  ),
)
