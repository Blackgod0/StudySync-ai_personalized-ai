import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { useOnboarding } from "@/hooks/use-onboarding";
import { useLearningPreferences, LearningStyle, SkillLevel } from "@/hooks/use-learning-preferences";
import { WelcomeModal } from "./WelcomeModal";
import { OnboardingTooltip } from "./OnboardingTooltip";
import { LearningStyleQuiz } from "./LearningStyleQuiz";
import { useToast } from "@/hooks/use-toast";

export function OnboardingProvider() {
  const {
    showWelcome,
    showTour,
    currentStep,
    currentStepData,
    totalSteps,
    startTour,
    skipOnboarding,
    nextStep,
    prevStep,
    resetOnboarding,
  } = useOnboarding();

  const { preferences, savePreferences, hasCompletedQuiz } = useLearningPreferences();
  const { toast } = useToast();
  
  const [showQuiz, setShowQuiz] = useState(false);
  const [pendingTourStart, setPendingTourStart] = useState(false);

  // Listen for reset events from useOnboardingActions
  useEffect(() => {
    const handleReset = () => {
      resetOnboarding();
    };

    window.addEventListener("onboarding-reset", handleReset);
    return () => window.removeEventListener("onboarding-reset", handleReset);
  }, [resetOnboarding]);

  // Show quiz after tour is completed if not already done
  useEffect(() => {
    if (!showWelcome && !showTour && pendingTourStart && !hasCompletedQuiz) {
      setShowQuiz(true);
      setPendingTourStart(false);
    }
  }, [showWelcome, showTour, pendingTourStart, hasCompletedQuiz]);

  const handleStartTour = () => {
    setPendingTourStart(true);
    startTour();
  };

  const handleSkipOnboarding = () => {
    skipOnboarding();
    // Show quiz even if tour is skipped
    if (!hasCompletedQuiz) {
      setShowQuiz(true);
    }
  };

  const handleQuizComplete = (style: LearningStyle, level: SkillLevel) => {
    savePreferences({ learningStyle: style, skillLevel: level });
    setShowQuiz(false);
    toast({
      title: "Preferences Saved! 🎉",
      description: `Your learning style is set to ${style}. AI hints will be personalized for you.`,
    });
  };

  const handleQuizSkip = () => {
    setShowQuiz(false);
    // Save default preferences
    savePreferences({ learningStyle: "mixed", skillLevel: "intermediate" });
  };

  return (
    <>
      <WelcomeModal
        open={showWelcome}
        onStartTour={handleStartTour}
        onSkip={handleSkipOnboarding}
      />

      <AnimatePresence>
        {showTour && currentStepData && (
          <OnboardingTooltip
            step={currentStepData}
            currentStep={currentStep}
            totalSteps={totalSteps}
            onNext={nextStep}
            onPrev={prevStep}
            onSkip={skipOnboarding}
            isLastStep={currentStep === totalSteps - 1}
          />
        )}
      </AnimatePresence>

      <LearningStyleQuiz
        open={showQuiz}
        onComplete={handleQuizComplete}
        onSkip={handleQuizSkip}
      />
    </>
  );
}
