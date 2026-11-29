import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router'

import type { OnboardingItem } from '../../constants/onboarding'

import OnboardingContent from '../../components/onboarding/OnboardingContent'
import OnboardingHeader from '../../components/onboarding/OnboardingHeader'
import OnboardingImage from '../../components/onboarding/OnboardingImage'

interface OnboardingPageProps {
  item: OnboardingItem
  currentStep: number
  onContinue: () => void
  onSkip: () => void
  onSignIn: () => void
}

const AUTO_ADVANCE_MS = 5000

function OnboardingPage({
  item,
  currentStep,
  onContinue,
  onSkip,
  onSignIn,
}: OnboardingPageProps) {
  const navigate = useNavigate()
  const touchStartX = useRef<number | null>(null)

  /*
    Auto-advance: step 1 -> step 2 -> step 3 every few seconds.
    Step 3 stays put so the user can tap "Get Started".
  */
  useEffect(() => {
    if (currentStep >= 3) {
      return
    }

    const timer = window.setTimeout(() => {
      onContinue()
    }, AUTO_ADVANCE_MS)

    return () => window.clearTimeout(timer)
  }, [currentStep, onContinue])

  /*
    Swipe left -> next step, swipe right -> previous step.
  */
  const handleTouchStart = (event: React.TouchEvent) => {
    touchStartX.current = event.touches[0].clientX
  }

  const handleTouchEnd = (event: React.TouchEvent) => {
    if (touchStartX.current === null) {
      return
    }

    const deltaX =
      event.changedTouches[0].clientX - touchStartX.current
    touchStartX.current = null

    if (Math.abs(deltaX) < 60) {
      return
    }

    if (deltaX < 0) {
      if (currentStep < 3) {
        onContinue()
      }
    } else if (currentStep > 1) {
      navigate(`/onboarding/step-${currentStep - 1}`)
    }
  }

  return (
    <main
      key={currentStep}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      style={{
        animation: 'onboarding-slide-in 0.45s ease-out',
      }}
      className="
        min-h-screen
        overflow-x-hidden
        bg-white
      "
    >
      {/* =====================================================
          DESKTOP ONBOARDING
          ===================================================== */}

      <div
        className="
          hidden
          h-screen
          min-h-screen
          w-full
          items-start
          gap-8
          overflow-y-auto
          bg-[#f6f8f5]
          pl-8
          lg:flex
        "
      >
        {/* ===================================================
            LEFT IMAGE SECTION
            =================================================== */}

        <div
          className="
            h-[calc(100vh-64px)]
            w-[52.6%]
            shrink-0
            pt-8
          "
        >
          <OnboardingImage
            item={item}
            onSkip={onSkip}
          />
        </div>

        {/* ===================================================
            RIGHT CONTENT SECTION

            IMPORTANT:
            This is FULL viewport height.

            It is no longer constrained by the image.
            =================================================== */}

        <section
          className="
            flex
            min-h-screen
            w-full
            flex-1
            flex-col
            bg-white
            px-8
            pb-8
            pt-8
            lg:min-h-screen
            lg:px-[64px]
            xl:px-[64px]
          "
        >
          {/* Desktop step counter */}
          <OnboardingHeader
            currentStep={currentStep}
            totalSteps={3}
            onSkip={onSkip}
            onSignIn={onSignIn}
          />

          {/* Desktop content */}
          <OnboardingContent
            item={item}
            currentStep={currentStep}
            totalSteps={3}
            onContinue={onContinue}
          />
        </section>
      </div>

      {/* =====================================================
          MOBILE ONBOARDING
          ===================================================== */}

      <div
        className="
          flex
          min-h-screen
          w-full
          flex-col
          bg-white
          px-[39px]
          pb-7
          pt-[17px]
          lg:hidden
        "
      >
        {/* Mobile logo + Skip */}
        <OnboardingHeader
          currentStep={currentStep}
          totalSteps={3}
          onSkip={onSkip}
          onSignIn={onSignIn}
        />

        {/* ===========================
            MOBILE IMAGE
            =========================== */}

        <div
          className="
            mt-[25px]
            h-[449px]
            w-full
            shrink-0
            overflow-hidden
            rounded-[27px]
          "
        >
          <img
            src={item.image}
            alt=""
            className="
              h-full
              w-full
              object-cover
              object-center
            "
          />
        </div>

        {/* Mobile content */}
        <OnboardingContent
          item={item}
          currentStep={currentStep}
          totalSteps={3}
          onContinue={onContinue}
        />
      </div>
    </main>
  )
}

export default OnboardingPage