import GoogleAuthModal from '../../components/auth/GoogleAuthModal'
import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router';
import {
  readCheckoutResume,
  resolveCheckoutNext,
  resolvePostAuthDestination,
  saveCheckoutResume,
  withCheckoutNext,
} from '../../routes/checkoutResume'


import {
  ArrowLeft,
  ArrowRight,
  Check,
  Circle,
} from 'lucide-react'

import Logo from '../../components/ui/Logo'
import Button from '../../components/ui/Button'
import AuthInput from '../../components/auth/AuthInput'
import PasswordInput from '../../components/auth/PasswordInput'
import SocialButton from '../../components/auth/SocialButton'
import ValidationMessage from '../../components/auth/ValidationMessage'

import googleIcon from '../../assets/icons/Google_icon.svg'
//import githubIcon from '../../assets/icons/GitIcon_darkBG.svg';
import EmailIcon from "../../assets/icons/email.svg";
import stampBadge from "../../assets/icons/stamp_2.svg"
import VerifyEmail from '../../components/auth/VerifyEmail';
import verifyEmailIcon from "../../assets/icons/sendEmail.svg";
import { useAuthStore } from '../../store/auth.store'
import { api } from '../../services/api'
import {
  getPasswordChecks,
  validateStrongPin,
} from '../../utils/credentialValidation'

interface CreateAccountPageProps {
  onBack?: () => void
  onSignIn?: () => void
}

function CreateAccountPage({
  onBack,
  onSignIn,
}: CreateAccountPageProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const queryNext = resolveCheckoutNext(
    new URLSearchParams(location.search).get('next'),
  );
  const nextDest = queryNext ?? readCheckoutResume();

  useEffect(() => {
    if (queryNext) {
      saveCheckoutResume(queryNext);
    }
  }, [queryNext]);

  const createAccount = useAuthStore(
    (state) => state.createAccount,
  )
  
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [transactionPin, setTransactionPin] = useState('')
  const [confirmTransactionPin, setConfirmTransactionPin] = useState('')
  const [acceptedTerms, setAcceptedTerms] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [otpWarning, setOtpWarning] = useState('')
  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [showVerifyModal, setShowVerifyModal] = useState(false)
  const [showPedxoAccountModal, setShowPedxoAccountModal] = useState(false)

  const passwordChecks = getPasswordChecks(password, {
    email,
    firstName,
    lastName,
  })
  const passwordsMismatch =
    Boolean(confirmPassword) && password !== confirmPassword
  const pinsMismatch =
    Boolean(confirmTransactionPin) && transactionPin !== confirmTransactionPin

  /*
    =========================================================
    CREATE ACCOUNT VALIDATION
    =========================================================
  */

    const handleSubmit = async () => {
      setError('')
      setOtpWarning('')
    
      if (!firstName.trim()) {
        setError('Please enter your first name.')
        return
      }

      if (!lastName.trim()) {
        setError('Please enter your last name.')
        return
      }

      if (!email.trim()) {
        setError('Enter your email to continue.')
        return
      }
    
      if (!password.trim()) {
        setError('Enter your password to continue.')
        return
      }
    
      if (!passwordChecks.isValid) {
        setError(
          passwordChecks.error ||
            'Your password does not meet all security requirements.',
        )
        return
      }

      if (password !== confirmPassword) {
        setError('Passwords do not match.')
        return
      }

      const pinError = validateStrongPin(transactionPin.trim())
      if (pinError) {
        setError(pinError)
        return
      }

      if (transactionPin !== confirmTransactionPin) {
        setError('Transaction PINs do not match.')
        return
      }
    
      if (!acceptedTerms) {
        setError(
          'Please accept the Terms & Privacy Policy to continue.',
        )
        return
      }
    
      setLoading(true)

      let registeredRes: Awaited<ReturnType<typeof api.register>> | null = null
      try {
        const res = await api.register({
          email: email.trim().toLowerCase(),
          password,
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          transaction_pin: transactionPin.trim(),
        })
        registeredRes = res
        if (res?.token) {
          api.setToken(res.token)
        }
        if (res?.email_sent === false && res?.otp_message) {
          setOtpWarning(res.otp_message)
        }
      } catch (err: unknown) {
        const message =
          err instanceof Error
            ? err.message
            : 'Unable to create account. Please try again.'
        console.warn('Registration response:', message)
        setError(message)
        setLoading(false)
        return
      }

      createAccount(
        email.trim(),
        password,
      )
    
      setLoading(false)
      if (registeredRes?.token && registeredRes?.user?.email_verified) {
        if (!registeredRes.user.has_pin) {
          navigate(withCheckoutNext('/create-transaction-pin', nextDest), {
            replace: true,
          })
          return
        }
        navigate(resolvePostAuthDestination(location.search, '/dashboard'), {
          replace: true,
        })
        return
      }
      setShowVerifyModal(true)
    }
  
    /*
      =========================================================
      VERIFY EMAIL MODAL -> OTP PAGE
      =========================================================
    */
  
    const handleVerifyEmail = async () => {
      setLoading(true)
  
      await new Promise((resolve) =>
        setTimeout(resolve, 1000),
      )
  
      setLoading(false)
  
      /*
        Pass the user's email to the OTP page.
      */
  
      navigate(withCheckoutNext('/otp-verify-email', nextDest), {
        state: {
          email: email.trim().toLowerCase(),
          otpAlreadySent: true,
          otpWarning,
          next: nextDest ?? undefined,
        },
      })
    }
  
    /*
      =========================================================
      CLOSE MODAL
      =========================================================
    */
  
    // const handleModalBack = () => {
    //   setShowVerifyModal(false)
    // }

  return (
    <main
      className="
        min-h-screen
        bg-white
      "
    >
      {/* =====================================================
          DESKTOP
          ===================================================== */}

      <section
        className="
          hidden
          min-h-screen
          lg:flex
        "
      >
        {/* ===================================================
            LEFT GREEN SECTION
            =================================================== */}

        <div
          className="
            flex
            w-[50%]
            flex-col
            bg-[radial-gradient(126.55%_96.03%_at_30%_20%,#3BCA60_0%,#005F21_70%)]
            px-6
            py-10
            text-white
            xl:px-10
          "
        >
          <Logo
            light
            showText
            size="md"
          />

          <div
            className="
              mt-auto
              mb-auto
              max-w-[490px]
            "
          >
            <h1
              className="
                text-[48px]
                font-medium
                leading-[1.02]
                tracking-[-0.055em]
              "
            >
              Fund once.{' '}

              <span className="italic text-[#3bca60]">
              Pay everywhere.
              </span>
            </h1>

            <p
              className="
                mt-5
                text-[14px]
                text-white/75
              "
            >
              Open a multi-currency wallet in minutes. NGN, USD, GBP, <br />
              EUR, USDT and USDC — one balance for every Pedxo <br />
              service.
            </p>

            {/* Benefits */}

            <div className="mt-10 space-y-4">
              <Benefit>
                Instant Pedxo → Pedxo transfers, zero fees
              </Benefit>

              <Benefit>
                Bank-grade security with KYC-tiered limits
              </Benefit>

              <Benefit>
               Full statements and receipted history
              </Benefit>
            </div>
          </div>

          <p
            className="
              text-[12px]
              leading-5
              font-normal
              text-white/60
            "
          >
           SECURED · REGULATED · MULTI-CURRENCY
          </p>
        </div>

        {/* ===================================================
            RIGHT FORM SECTION
            =================================================== */}

        <div
          className="
            flex
            min-h-screen
            flex-1
            flex-col
            px-10
            py-10
            xl:px-20
          "
        >
          {/* Header */}

          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onBack}
              className="
                inline-flex
                items-center
                gap-1.5
                text-[14px]
                text-pedxo-gray
              "
            >
              <ArrowLeft
                size={14}
                strokeWidth={1.5}
              />

              Back
            </button>

            <button
              type="button"
              onClick={onSignIn}
              className="
                text-[14px]
                text-pedxo-gray
                font-normal
              "
            >
              Sign in
            </button>
          </div>

          {/* Form */}

          <div
            className="
              mx-auto
              mt-12
              w-full
              max-w-[440px]
            "
          >
            <h2
              className="
                text-[36px]
                font-semibold
                leading-tight
                tracking-[-0.04em]
              "
            >
              Create your{' '}

              <span className="
              bg-[linear-gradient(108.05deg,#1CA045_0%,#3BCA60_100%)]
              bg-clip-text
              text-transparent
              italic">
                account
              </span>
            </h2>

            <p
              className="
                mt-2
                text-[14px]
                text-pedxo-gray
                font-normal
              "
            >
              Verify once, transact forever.
            </p>

            {/* ==========================
            DESKTOP FORM
            HIDDEN WHEN MODAL OPENS
          ============================ */}

          {!showVerifyModal && (<>
            {/* Email sign-up button */}

            <div
              className="
                mt-8
                rounded-full
                border
                border-pedxo-border
                bg-[#f7f9f7]
                p-1
              "
            >
              <button
                type="button"
                onClick={() => setShowPedxoAccountModal(true)}
                className="
                  flex
                  h-[44px]
                  w-full
                  cursor-pointer
                  items-center
                  justify-center
                  gap-2
                  rounded-full
                  bg-white
                  text-[14px]
                  font-medium
                  shadow-sm
                  hover:bg-gray-50
                "
              >
                <img src={EmailIcon} alt="email"/>

                <span>Sign up with your pedxo account Email</span>
              </button>
            </div>

            <div className="mt-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <AuthInput
                  label="First name"
                  type="text"
                  value={firstName}
                  onChange={(event) =>
                    setFirstName(event.target.value)
                  }
                  placeholder="e.g. John"
                />

                <AuthInput
                  label="Last name"
                  type="text"
                  value={lastName}
                  onChange={(event) =>
                    setLastName(event.target.value)
                  }
                  placeholder="e.g. Doe"
                />
              </div>

              <AuthInput
                label="Email address"
                type="email"
                value={email}
                onChange={(event) =>
                  setEmail(event.target.value)
                }
                placeholder="Enter your email address"
                helperText="We'll send a verification code."
              />

              <PasswordInput
                value={password}
                onChange={setPassword}
                showPasswordHint={false}
              />

              <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] px-3.5 py-2.5 text-[11px]">
                {[
                  { ok: passwordChecks.minLength, label: '8+ characters' },
                  { ok: passwordChecks.hasUpper, label: 'Uppercase letter' },
                  { ok: passwordChecks.hasLower, label: 'Lowercase letter' },
                  { ok: passwordChecks.hasNumber, label: 'At least 1 number' },
                  { ok: passwordChecks.hasSpecial, label: 'Special char (!@#$)' },
                  { ok: passwordChecks.notCommonOrPersonal, label: 'No common/name' },
                ].map((item) => (
                  <div
                    key={item.label}
                    className={`flex items-center gap-1.5 ${
                      item.ok ? 'text-[#1CA045] font-medium' : 'text-[#6E736E]'
                    }`}
                  >
                    {item.ok ? <Check size={12} /> : <Circle size={10} />}
                    <span>{item.label}</span>
                  </div>
                ))}
              </div>

              <div>
                <PasswordInput
                  label="Confirm password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  showPasswordHint={false}
                />
                {passwordsMismatch && (
                  <p className="mt-1.5 text-[11px] font-medium text-rose-600">
                    Passwords do not match.
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <AuthInput
                  label="6-Digit Transaction PIN"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={transactionPin}
                  onChange={(event) =>
                    setTransactionPin(event.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="••••••"
                />

                <AuthInput
                  label="Confirm PIN"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={confirmTransactionPin}
                  onChange={(event) =>
                    setConfirmTransactionPin(event.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  placeholder="••••••"
                />
              </div>
              <p className="-mt-2 text-[11px] text-pedxo-gray">
                Avoid easy PINs like 123456, 111111, or repeated digits.
              </p>
              {pinsMismatch && (
                <p className="-mt-2 text-[11px] font-medium text-rose-600">
                  Transaction PINs do not match.
                </p>
              )}

              {/* Terms */}

              <label
                className="
                  flex
                  cursor-pointer
                  items-start
                  gap-3
                  text-[12px]
                  leading-5
                  text-[#454b47]
                "
              >
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(event) =>
                    setAcceptedTerms(
                      event.target.checked,
                    )
                  }
                  className="
                    mt-0.5
                    h-4
                    w-4
                    accent-pedxo-green
                  "
                />

                <span>
                  I agree to Pedxo's{' '}
                  <u>Terms & Privacy Policy</u>.
                  KYC verification is required to
                  fund your wallet.
                </span>
              </label>

              {/* Validation */}

              {error && (
                <ValidationMessage
                  message={error}
                />
              )}

              {/* Create */}

              <Button
                type="button"
                onClick={handleSubmit}
                loading={loading}
                className="
                  h-[52px]
                  w-full
                  text-[14px]
                "
              >
                Create account

                <ArrowRight
                  size={17}
                  strokeWidth={1.8}
                />
              </Button>

              {/* Security */}

              <p
                className="
                  flex
                  items-center
                  justify-center
                  gap-2
                  text-[12px]
                  text-pedxo-gray
                "
              >
                
                <img src={stampBadge} alt="stamp badge" className="h-4 w-4"/>

                256-bit encryption · KYC-tiered
                limits
              </p>

              <SocialButton icon={googleIcon} onClick={() => setShowGoogleModal(true)}>
                Continue with Google
              </SocialButton>

              

              <p
                className="
                  pt-1
                  text-center
                  text-[14px]
                  text-pedxo-gray
                "
              >
                Already have an account?{' '}

                <button
                  type="button"
                  onClick={onSignIn}
                  className="text-pedxo-green"
                >
                  Sign in
                </button>
              </p>
            </div>
            </>)}
          </div>
          {/* Verify Email modal */}

          {showVerifyModal && (
            <VerifyEmail
              email={email}
              icon={verifyEmailIcon}
              onVerify={handleVerifyEmail}
              loading={loading}
            />
          )}
        </div>
      </section>

      {/* =====================================================
          MOBILE
          ===================================================== */}

      <section
        className="
          flex
          min-h-screen
          flex-col
          px-10
          pb-6
          pt-5
          lg:hidden
        "
      >
        {/* Header */}

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="
              inline-flex
              items-center
              gap-1.5
              text-[13px]
              text-pedxo-gray
            "
          >
            <ArrowLeft
              size={16}
              strokeWidth={1.5}
            />

            Back
          </button>

          <button
            type="button"
            onClick={onSignIn}
            className="
              text-[13px]
              text-pedxo-gray
            "
          >
            Sign in
          </button>
        </div>

        {/* Heading */}

        <div className="mt-12">
          <h1
            className="
              md:text-[30px]
              text-[20px]
              font-semibold
              leading-[1.05]
              tracking-[-0.045em]
            "
          >
            Create your{' '}

            <span className="
              bg-[linear-gradient(108.05deg,#1CA045_0%,#3BCA60_100%)]
              bg-clip-text
              text-transparent
              italic">
                account
              </span>
          </h1>

          <p
            className="
              mt-2
              md:text-[14px]
              text-[12px]
              text-pedxo-gray
            "
          >
            Verify once, transact forever.
          </p>
        </div>

        
        {/* ==========================
            MOBILE FORM
            HIDDEN WHEN MODAL OPENS
          ============================ */}
        {!showVerifyModal && (
        <>

        {/* Email sign-up */}
        <div
          className="
            mt-8
            rounded-full
            border
            border-pedxo-border
            bg-[#f7f9f7]
            p-1
          "
        >
          <button
            type="button"
            onClick={() => setShowPedxoAccountModal(true)}
            className="
              flex
              h-[44px]
              w-full
              cursor-pointer
              items-center
              justify-center
              gap-1.5
              rounded-full
              bg-white
              text-[10px]
              font-medium
              shadow-sm
              px-2
              hover:bg-gray-50
            "
          >
            <img src={EmailIcon} alt="email" className="w-3 h-3"/>

            <span className="text-[10px]">Sign up with your pedxo account Email</span>
          </button>
        </div>

        {/* Form */}

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            <AuthInput
              label="First name"
              type="text"
              value={firstName}
              onChange={(event) =>
                setFirstName(event.target.value)
              }
              placeholder="First name"
              className="text-[11px]"
            />

            <AuthInput
              label="Last name"
              type="text"
              value={lastName}
              onChange={(event) =>
                setLastName(event.target.value)
              }
              placeholder="Last name"
              className="text-[11px]"
            />
          </div>

          <AuthInput
            label="Email address"
            type="email"
            value={email}
            onChange={(event) =>
              setEmail(event.target.value)
            }
            placeholder="Enter your email address"
            helperText="We'll send a verification code."
            className="text-[11px]"
          />

          <PasswordInput
            value={password}
            onChange={setPassword}
            showPasswordHint={false}
          />

          <div className="grid grid-cols-2 gap-x-2 gap-y-1.5 rounded-2xl border border-[#E2E6E2] bg-[#FAFBF9] px-3 py-2 text-[10px]">
            {[
              { ok: passwordChecks.minLength, label: '8+ characters' },
              { ok: passwordChecks.hasUpper, label: 'Uppercase letter' },
              { ok: passwordChecks.hasLower, label: 'Lowercase letter' },
              { ok: passwordChecks.hasNumber, label: 'At least 1 number' },
              { ok: passwordChecks.hasSpecial, label: 'Special char (!@#$)' },
              { ok: passwordChecks.notCommonOrPersonal, label: 'No common/name' },
            ].map((item) => (
              <div
                key={item.label}
                className={`flex items-center gap-1 ${
                  item.ok ? 'text-[#1CA045] font-medium' : 'text-[#6E736E]'
                }`}
              >
                {item.ok ? <Check size={11} /> : <Circle size={9} />}
                <span>{item.label}</span>
              </div>
            ))}
          </div>

          <div>
            <PasswordInput
              label="Confirm password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChange={setConfirmPassword}
              showPasswordHint={false}
            />
            {passwordsMismatch && (
              <p className="mt-1 text-[10px] font-medium text-rose-600">
                Passwords do not match.
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <AuthInput
              label="Transaction PIN"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={transactionPin}
              onChange={(event) =>
                setTransactionPin(event.target.value.replace(/\D/g, '').slice(0, 6))
              }
              placeholder="••••••"
              className="text-[11px]"
            />

            <AuthInput
              label="Confirm PIN"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={confirmTransactionPin}
              onChange={(event) =>
                setConfirmTransactionPin(event.target.value.replace(/\D/g, '').slice(0, 6))
              }
              placeholder="••••••"
              className="text-[11px]"
            />
          </div>
          <p className="-mt-2 text-[10px] text-pedxo-gray">
            Avoid easy PINs like 123456 or 111111.
          </p>
          {pinsMismatch && (
            <p className="-mt-2 text-[10px] font-medium text-rose-600">
              Transaction PINs do not match.
            </p>
          )}

          {/* Terms */}

          <label
            className="
              flex
              cursor-pointer
              items-start
              gap-3
              text-[12px]
              leading-5
              text-[#454b47]
            "
          >
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(event) =>
                setAcceptedTerms(
                  event.target.checked,
                )
              }
              className="
                mt-0.5
                h-4
                w-4
                shrink-0
                accent-pedxo-green
                text-[12px]
              "
            />

            <span>
              I agree to Pedxo's{' '}
              <u>Terms & Privacy Policy</u>. KYC
              verification is required to fund your
              wallet.
            </span>
          </label>

          {/* Validation */}

          {error && (
            <ValidationMessage
              message={error}
            />
          )}

          {/* Create account */}

          <Button
            type="button"
            onClick={handleSubmit}
            loading={loading}
            className="
              h-[52px]
              w-full
              text-[14px]
            "
          >
            Create account

            <ArrowRight
              size={17}
              strokeWidth={1.8}
            />
          </Button>

          {/* Security */}

          <p
            className="
              flex
              items-center
              justify-center
              gap-2
              text-[12px]
              text-pedxo-gray
            "
          >
            <img src={stampBadge} alt="stamp badge" className="h-4 w-4"/>

            256-bit encryption · KYC-tiered limits
          </p>

          {/* Social */}

          <SocialButton icon={googleIcon} onClick={() => setShowGoogleModal(true)}>
            Continue with Google
          </SocialButton>

          

          <p
            className="
              pb-2
              pt-1
              text-center
              text-[14px]
              text-pedxo-gray
            "
          >
            Already have an account?{' '}

            <button
              type="button"
              onClick={onSignIn}
              className="text-pedxo-green"
            >
              Sign in
            </button>
          </p>
        </div>
        </>
        )}
      </section>
      {/* Verify Email modal */}

      {showVerifyModal && (
        <VerifyEmail
          email={email}
          icon={verifyEmailIcon}
          onVerify={handleVerifyEmail}
          loading={loading}
          />
        )}
      <GoogleAuthModal
        isOpen={showGoogleModal}
        onClose={() => setShowGoogleModal(false)}
        onSuccess={() => {
          setShowGoogleModal(false);
          navigate(resolvePostAuthDestination(location.search, '/dashboard'), {
            replace: true,
          });
        }}
      />

      {showPedxoAccountModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          onClick={() => setShowPedxoAccountModal(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-pedxo-border bg-white p-6 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#E8F6EC]">
                <img src={EmailIcon} alt="email" className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-pedxo-black">
                  Already have a Pedxo.com account?
                </h3>
                <p className="text-xs text-pedxo-gray">
                  No need to create a new wallet account from scratch.
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-pedxo-gray">
              If you already have an account on <strong>Pedxo.com</strong>, simply go to{' '}
              <strong>Sign in</strong> and enter your Pedxo.com email address and password.
              Your Pedxo Pay wallet will sync automatically.
            </p>

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowPedxoAccountModal(false)}
                className="rounded-full border border-pedxo-border px-5 py-2.5 text-xs font-medium text-pedxo-black hover:bg-gray-50 transition"
              >
                Stay here
              </button>
              <Button
                type="button"
                onClick={() => {
                  setShowPedxoAccountModal(false)
                  if (onSignIn && !nextDest) {
                    onSignIn()
                  } else {
                    navigate(withCheckoutNext('/sign-in', nextDest))
                  }
                }}
                className="h-[42px] px-5 text-xs"
              >
                Go to Sign in
                <ArrowRight size={15} strokeWidth={1.8} />
              </Button>
            </div>
          </div>
        </div>
      )}
    </main>
     )
    }

function Benefit({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        className="
          flex
          h-7
          w-7
          shrink-0
          items-center
          justify-center
          rounded-full
          bg-white/15
        "
      >
        <Check
          size={14}
          strokeWidth={2}
        />
      </span>

      <span
        className="
          text-[14px]
          text-white/90
        "
      >
        {children}
      </span>
    </div>
  )
}

export default CreateAccountPage