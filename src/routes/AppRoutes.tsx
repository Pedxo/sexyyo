import { createBrowserRouter, Navigate } from 'react-router'

import ConfirmPIN from '../pages/auth/ConfirmPIN'
import CreatePassCode from '../pages/auth/CreatePassCode'
import CreateTransactionPIN from '../pages/auth/CreateTransactionPIN'
import ForgotPasswordPage from '../pages/auth/ForgotPasswordPage'
import OTPVerifyEmailPage from '../pages/auth/OTPVerifyEmailPage'
import ResetNewPassword from '../pages/auth/ResetNewPassword'
import SignInPage from '../pages/auth/SignInPage'

import LandingPage from '../pages/LandingPage'
import CheckoutPage from '../pages/checkout/CheckoutPage'

import StepOne from '../pages/onboarding/StepOne'
import StepTwo from '../pages/onboarding/StepTwo'
import StepThree from '../pages/onboarding/StepThree'

import DashboardPage from '../pages/dashboard/DashboardPage'
import TransactionsPage from '../pages/dashboard/TransactionsPage'
import WalletsPage from '../pages/dashboard/WalletsPage'
import PayoutsPage from '../pages/dashboard/PayoutsPage'
import DevelopersPage from '../pages/dashboard/DevelopersPage'
import SettingsPage from '../pages/dashboard/SettingsPage'

import ProtectedRoute from '../components/auth/ProtectedRoute'
import DashboardLayout from '../components/dashboard/DashboardLayout'
import AdminLoginPage from '../pages/admin/AdminLoginPage'
import AdminDashboardPage from '../pages/admin/AdminDashboardPage'
import {
  CreateAccountWrapper,
  GetStartedWrapper,
  SignUpRedirect,
} from './AuthRouteWrappers'

const router =
  createBrowserRouter([
    {
      path: '/',
      Component: LandingPage,
    },
    {
      path: '/landing',
      element: <Navigate to="/" replace />,
    },
    {
      path: '/sign-up',
      Component: SignUpRedirect,
    },

    {
      path: '/checkout',
      Component: ProtectedRoute,
      children: [
        {
          index: true,
          Component: CheckoutPage,
        },
      ],
    },

    {
      path: '/onboarding/step-1',
      Component: StepOne,
    },

    {
      path: '/onboarding/step-2',
      Component: StepTwo,
    },

    {
      path: '/onboarding/step-3',
      Component: StepThree,
    },

    {
      path: '/get-started',
      Component: GetStartedWrapper,
    },

    {
      path: '/create-account',
      Component: CreateAccountWrapper,
    },

    {
      path: '/otp-verify-email',
      Component: OTPVerifyEmailPage,
    },

    {
      path: '/create-transaction-pin',
      Component: CreateTransactionPIN,
    },

    {
      path: '/confirm-pin',
      Component: ConfirmPIN,
    },

    {
      path: '/sign-in',
      Component: SignInPage,
    },

    {
      path: '/create-pass-code',
      Component: CreatePassCode,
    },

    {
      path: '/forgot-password',
      Component: ForgotPasswordPage,
    },

    {
      path: '/reset-new-password',
      Component: ResetNewPassword,
    },

    /*
      =========================================================
      DASHBOARD (Protected Route)
      =========================================================
    */

    {
      path: '/dashboard',
      Component: ProtectedRoute,
      children: [
        {
          path: '',
          Component: DashboardLayout,
          children: [
            {
              index: true,
              Component: DashboardPage,
            },
            {
              path: 'wallets',
              Component: WalletsPage,
            },
            {
              path: 'transactions',
              Component: TransactionsPage,
            },
            {
              path: 'payouts',
              Component: PayoutsPage,
            },
            {
              path: 'developers',
              Component: DevelopersPage,
            },
            {
              path: 'settings',
              Component: SettingsPage,
            },
          ],
        },
      ],
    },

    {
      path: '/admin/login',
      Component: AdminLoginPage,
    },

    {
      path: '/admin',
      Component: AdminDashboardPage,
    },

    {
      path: '*',
      element: <Navigate to="/" replace />,
    },
  ])

export default router
