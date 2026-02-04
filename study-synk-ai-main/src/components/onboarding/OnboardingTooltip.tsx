import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ChevronLeft, ChevronRight, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OnboardingStep } from "@/hooks/use-onboarding";

interface OnboardingTooltipProps {
  step: OnboardingStep;
  currentStep: number;
  totalSteps: number;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
  isLastStep: boolean;
}

interface Position {
  top: number;
  left: number;
  arrowPosition: "top" | "bottom" | "left" | "right";
}

export function OnboardingTooltip({
  step,
  currentStep,
  totalSteps,
  onNext,
  onPrev,
  onSkip,
  isLastStep,
}: OnboardingTooltipProps) {
  const [position, setPosition] = useState<Position | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updatePosition = () => {
      const target = document.querySelector(step.target);
      if (!target || !tooltipRef.current) return;

      const targetRect = target.getBoundingClientRect();
      const tooltipRect = tooltipRef.current.getBoundingClientRect();
      const padding = 16;
      const arrowSize = 8;

      let top = 0;
      let left = 0;
      let arrowPosition: "top" | "bottom" | "left" | "right" = step.placement;

      switch (step.placement) {
        case "bottom":
          top = targetRect.bottom + padding + arrowSize;
          left = targetRect.left + targetRect.width / 2 - tooltipRect.width / 2;
          arrowPosition = "top";
          break;
        case "top":
          top = targetRect.top - tooltipRect.height - padding - arrowSize;
          left = targetRect.left + targetRect.width / 2 - tooltipRect.width / 2;
          arrowPosition = "bottom";
          break;
        case "left":
          top = targetRect.top + targetRect.height / 2 - tooltipRect.height / 2;
          left = targetRect.left - tooltipRect.width - padding - arrowSize;
          arrowPosition = "right";
          break;
        case "right":
          top = targetRect.top + targetRect.height / 2 - tooltipRect.height / 2;
          left = targetRect.right + padding + arrowSize;
          arrowPosition = "left";
          break;
      }

      // Keep tooltip within viewport
      const viewportPadding = 16;
      left = Math.max(viewportPadding, Math.min(left, window.innerWidth - tooltipRect.width - viewportPadding));
      top = Math.max(viewportPadding, Math.min(top, window.innerHeight - tooltipRect.height - viewportPadding));

      setPosition({ top, left, arrowPosition });

      // Highlight the target element
      target.classList.add("ring-2", "ring-primary", "ring-offset-2", "ring-offset-background", "z-50", "relative");
    };

    // Initial position
    setTimeout(updatePosition, 100);

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition);

      // Clean up highlight
      const target = document.querySelector(step.target);
      if (target) {
        target.classList.remove("ring-2", "ring-primary", "ring-offset-2", "ring-offset-background", "z-50", "relative");
      }
    };
  }, [step]);

  const arrowStyles: Record<string, string> = {
    top: "bottom-full left-1/2 -translate-x-1/2 border-b-card border-x-transparent border-t-transparent",
    bottom: "top-full left-1/2 -translate-x-1/2 border-t-card border-x-transparent border-b-transparent",
    left: "right-full top-1/2 -translate-y-1/2 border-r-card border-y-transparent border-l-transparent",
    right: "left-full top-1/2 -translate-y-1/2 border-l-card border-y-transparent border-r-transparent",
  };

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40"
        onClick={onSkip}
      />

      {/* Tooltip */}
      <motion.div
        ref={tooltipRef}
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ 
          opacity: position ? 1 : 0, 
          scale: position ? 1 : 0.9,
          top: position?.top ?? 0,
          left: position?.left ?? 0,
        }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ type: "spring", damping: 25, stiffness: 300 }}
        className="fixed z-50 w-80 bg-card border border-border rounded-xl shadow-xl"
        style={{ visibility: position ? "visible" : "hidden" }}
      >
        {/* Arrow */}
        {position && (
          <div
            className={`absolute w-0 h-0 border-8 ${arrowStyles[position.arrowPosition]}`}
          />
        )}

        {/* Header */}
        <div className="flex items-center justify-between p-4 pb-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-primary bg-primary/10 px-2 py-1 rounded-full">
              Step {currentStep + 1} of {totalSteps}
            </span>
          </div>
          <button
            onClick={onSkip}
            className="text-muted-foreground hover:text-foreground transition-colors p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="px-4 pb-2">
          <h3 className="font-heading font-semibold text-lg mb-1">{step.title}</h3>
          <p className="text-sm text-muted-foreground">{step.description}</p>
        </div>

        {/* Progress dots */}
        <div className="flex justify-center gap-1.5 py-3">
          {Array.from({ length: totalSteps }).map((_, i) => (
            <div
              key={i}
              className={`w-2 h-2 rounded-full transition-colors ${
                i === currentStep ? "bg-primary" : i < currentStep ? "bg-primary/50" : "bg-border"
              }`}
            />
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between p-4 pt-2 border-t border-border">
          <Button
            variant="ghost"
            size="sm"
            onClick={onPrev}
            disabled={currentStep === 0}
            className="gap-1"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </Button>
          <Button
            variant="gradient"
            size="sm"
            onClick={onNext}
            className="gap-1"
          >
            {isLastStep ? (
              <>
                Finish
                <Check className="w-4 h-4" />
              </>
            ) : (
              <>
                Next
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </Button>
        </div>
      </motion.div>
    </>
  );
}
