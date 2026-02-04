import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Clock, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface TestTimerProps {
  totalMinutes: number;
  onTimeUp: () => void;
  isPaused?: boolean;
}

export function TestTimer({ totalMinutes, onTimeUp, isPaused = false }: TestTimerProps) {
  const [secondsLeft, setSecondsLeft] = useState(totalMinutes * 60);

  useEffect(() => {
    if (isPaused || secondsLeft <= 0) return;

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          onTimeUp();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isPaused, secondsLeft, onTimeUp]);

  const minutes = Math.floor(secondsLeft / 60);
  const seconds = secondsLeft % 60;
  const percentLeft = (secondsLeft / (totalMinutes * 60)) * 100;
  const isLow = percentLeft < 20;
  const isCritical = percentLeft < 10;

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "fixed top-20 right-4 z-50 flex items-center gap-2 px-4 py-2 rounded-full border shadow-lg backdrop-blur-sm",
        isCritical
          ? "bg-destructive/90 border-destructive text-destructive-foreground animate-pulse"
          : isLow
          ? "bg-warning/90 border-warning text-warning-foreground"
          : "bg-background/90 border-border"
      )}
    >
      {isCritical ? (
        <AlertTriangle className="w-4 h-4" />
      ) : (
        <Clock className="w-4 h-4" />
      )}
      <span className="font-mono font-bold text-lg">
        {String(minutes).padStart(2, "0")}:{String(seconds).padStart(2, "0")}
      </span>
    </motion.div>
  );
}
