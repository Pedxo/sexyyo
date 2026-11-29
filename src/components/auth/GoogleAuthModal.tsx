import googleIcon from '../../assets/icons/Google_icon.svg'

interface GoogleAuthModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export default function GoogleAuthModal({
  isOpen,
  onClose,
}: GoogleAuthModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-fade-in">
      <div className="w-full max-w-[420px] rounded-3xl bg-white p-7 shadow-2xl transition-all text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-50 border border-gray-100 p-2.5 shadow-sm">
          <img src={googleIcon} alt="Google" className="h-full w-full object-contain" />
        </div>
        <h3 className="mt-4 text-[19px] font-semibold text-[#080C09]">
          Google Sign-In Coming Soon
        </h3>
        <p className="mt-2 text-[13px] leading-relaxed text-[#6E736E]">
          OAuth with Google is currently being configured. For your security, please sign in or create an account using your email and password.
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 w-full rounded-full bg-[#1CA045] py-3 text-[13px] font-semibold text-white hover:bg-[#005F21] transition"
        >
          Continue with Email
        </button>
      </div>
    </div>
  )
}
