import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface OnboardingStep {
  id: string;
  target: string;
  title: string;
  description: string;
  placement: "top" | "bottom" | "left" | "right";
}

const ONBOARDING_STEPS: OnboardingStep[] = [
  {
    id: "stats",
    target: "[data-onboarding='stats']",
    title: "Track Your Progress",
    description: "Monitor your study hours, active plans, completed tests, and average scores at a glance.",
    placement: "bottom",
  },
  {
    id: "study-plans",
    target: "[data-onboarding='study-plans']",
    title: "Your Study Plans",
    description: "View and manage all your personalized study plans. Each plan adapts to your learning style.",
    placement: "top",
  },
  {
    id: "quick-actions",
    target: "[data-onboarding='quick-actions']",
    title: "Quick Actions",
    description: "Create new study plans or jump straight into practice tests from here.",
    placement: "left",
  },
];

export function useOnboarding() {
  const { user } = useAuth();
  const [showWelcome, setShowWelcome] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(true);

  useEffect(() => {
    if (user) {
      checkOnboardingStatus();
    }
  }, [user]);

  const checkOnboardingStatus = async () => {
    if (!user) return;

    // Check localStorage first for immediate response
    const localCompleted = localStorage.getItem(`onboarding_completed_${user.id}`);
    if (localCompleted === "true") {
      setHasCompletedOnboarding(true);
      return;
    }

    // Check if user has any study plans (indicates they've used the app)
    const { data: plans } = await supabase
      .from("study_plans")
      .select("id")
      .eq("user_id", user.id)
      .limit(1);

    const isNewUser = !plans || plans.length === 0;
    
    if (isNewUser && !localCompleted) {
      setHasCompletedOnboarding(false);
      setShowWelcome(true);
    }
  };

  const startTour = useCallback(() => {
    setShowWelcome(false);
    setShowTour(true);
    setCurrentStep(0);
  }, []);

  const skipOnboarding = useCallback(() => {
    if (user) {
      localStorage.setItem(`onboarding_completed_${user.id}`, "true");
    }
    setShowWelcome(false);
    setShowTour(false);
    setHasCompletedOnboarding(true);
  }, [user]);

  const nextStep = useCallback(() => {
    if (currentStep < ONBOARDING_STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      completeTour();
    }
  }, [currentStep]);

  const prevStep = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  }, [currentStep]);

  const completeTour = useCallback(() => {
    if (user) {
      localStorage.setItem(`onboarding_completed_${user.id}`, "true");
    }
    setShowTour(false);
    setHasCompletedOnboarding(true);
  }, [user]);

  const resetOnboarding = useCallback(() => {
    if (user) {
      localStorage.removeItem(`onboarding_completed_${user.id}`);
    }
    setHasCompletedOnboarding(false);
    setCurrentStep(0);
    setShowWelcome(true);
  }, [user]);

  return {
    showWelcome,
    showTour,
    currentStep,
    steps: ONBOARDING_STEPS,
    currentStepData: ONBOARDING_STEPS[currentStep],
    hasCompletedOnboarding,
    startTour,
    skipOnboarding,
    nextStep,
    prevStep,
    completeTour,
    resetOnboarding,
    totalSteps: ONBOARDING_STEPS.length,
  };
}

// Lightweight hook for triggering onboarding reset from anywhere
export function useOnboardingActions() {
  const { user } = useAuth();

  const resetOnboarding = useCallback(() => {
    if (user) {
      localStorage.removeItem(`onboarding_completed_${user.id}`);
      // Dispatch custom event to notify OnboardingProvider
      window.dispatchEvent(new CustomEvent("onboarding-reset"));
    }
  }, [user]);

  return { resetOnboarding };
}
