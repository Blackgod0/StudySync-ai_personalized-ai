import { useState, useEffect, useCallback, useRef } from "react";

export interface SessionSignals {
  totalAttempts: number;
  failedTestCases: number;
  hasCompilationError: boolean;
  hasRuntimeError: boolean;
  timeSpentMinutes: number;
  recentErrors: string[];
  lastCodeChange: Date | null;
  codeChanges: number;
  idleTimeMinutes: number;
  progressStalled: boolean;
}

interface UseCodingSessionOptions {
  onProgressStalled?: () => void;
  onStruggleDetected?: (signals: SessionSignals) => void;
  stallThresholdMinutes?: number;
  idleThresholdMinutes?: number;
}

export function useCodingSession(options: UseCodingSessionOptions = {}) {
  const {
    onProgressStalled,
    onStruggleDetected,
    stallThresholdMinutes = 5,
    idleThresholdMinutes = 3,
  } = options;

  const [signals, setSignals] = useState<SessionSignals>({
    totalAttempts: 0,
    failedTestCases: 0,
    hasCompilationError: false,
    hasRuntimeError: false,
    timeSpentMinutes: 0,
    recentErrors: [],
    lastCodeChange: null,
    codeChanges: 0,
    idleTimeMinutes: 0,
    progressStalled: false,
  });

  const sessionStartRef = useRef<Date>(new Date());
  const lastCodeRef = useRef<string>("");
  const stallCheckTriggered = useRef<boolean>(false);
  const struggleCheckTriggered = useRef<boolean>(false);

  // Timer to track session duration and idle time
  useEffect(() => {
    const interval = setInterval(() => {
      setSignals((prev) => {
        const now = new Date();
        const sessionMinutes = Math.floor(
          (now.getTime() - sessionStartRef.current.getTime()) / 60000
        );

        const idleMinutes = prev.lastCodeChange
          ? Math.floor((now.getTime() - prev.lastCodeChange.getTime()) / 60000)
          : 0;

        const progressStalled = idleMinutes >= stallThresholdMinutes && prev.codeChanges > 0;

        // Trigger stall callback
        if (progressStalled && !stallCheckTriggered.current && onProgressStalled) {
          stallCheckTriggered.current = true;
          onProgressStalled();
        }

        // Reset stall trigger if user starts coding again
        if (idleMinutes < stallThresholdMinutes && stallCheckTriggered.current) {
          stallCheckTriggered.current = false;
        }

        return {
          ...prev,
          timeSpentMinutes: sessionMinutes,
          idleTimeMinutes: idleMinutes,
          progressStalled,
        };
      });
    }, 10000); // Check every 10 seconds

    return () => clearInterval(interval);
  }, [stallThresholdMinutes, onProgressStalled]);

  // Detect struggle patterns
  useEffect(() => {
    const isStruggling =
      (signals.failedTestCases >= 3 && signals.totalAttempts >= 2) ||
      (signals.hasCompilationError && signals.totalAttempts >= 2) ||
      (signals.timeSpentMinutes >= 10 && signals.totalAttempts === 0) ||
      (signals.recentErrors.length >= 3);

    if (isStruggling && !struggleCheckTriggered.current && onStruggleDetected) {
      struggleCheckTriggered.current = true;
      onStruggleDetected(signals);
    }
  }, [signals, onStruggleDetected]);

  const recordCodeChange = useCallback((newCode: string) => {
    if (newCode !== lastCodeRef.current) {
      lastCodeRef.current = newCode;
      setSignals((prev) => ({
        ...prev,
        lastCodeChange: new Date(),
        codeChanges: prev.codeChanges + 1,
      }));
    }
  }, []);

  const recordTestAttempt = useCallback(
    (passed: boolean, failedCount: number, errors?: string[]) => {
      setSignals((prev) => ({
        ...prev,
        totalAttempts: prev.totalAttempts + 1,
        failedTestCases: prev.failedTestCases + failedCount,
        recentErrors: errors
          ? [...errors.slice(0, 3), ...prev.recentErrors].slice(0, 5)
          : prev.recentErrors,
      }));
    },
    []
  );

  const recordCompilationError = useCallback((errorMessage?: string) => {
    setSignals((prev) => ({
      ...prev,
      hasCompilationError: true,
      recentErrors: errorMessage
        ? [errorMessage, ...prev.recentErrors].slice(0, 5)
        : prev.recentErrors,
    }));
  }, []);

  const recordRuntimeError = useCallback((errorMessage?: string) => {
    setSignals((prev) => ({
      ...prev,
      hasRuntimeError: true,
      recentErrors: errorMessage
        ? [errorMessage, ...prev.recentErrors].slice(0, 5)
        : prev.recentErrors,
    }));
  }, []);

  const resetSession = useCallback(() => {
    sessionStartRef.current = new Date();
    lastCodeRef.current = "";
    stallCheckTriggered.current = false;
    struggleCheckTriggered.current = false;
    setSignals({
      totalAttempts: 0,
      failedTestCases: 0,
      hasCompilationError: false,
      hasRuntimeError: false,
      timeSpentMinutes: 0,
      recentErrors: [],
      lastCodeChange: null,
      codeChanges: 0,
      idleTimeMinutes: 0,
      progressStalled: false,
    });
  }, []);

  const clearStruggleFlag = useCallback(() => {
    struggleCheckTriggered.current = false;
  }, []);

  // Calculate a "struggle score" from 0-100
  const calculateStruggleScore = useCallback((): number => {
    let score = 0;

    // Failed tests contribute
    score += Math.min(signals.failedTestCases * 10, 30);

    // Time without progress
    if (signals.timeSpentMinutes > 5 && signals.totalAttempts === 0) {
      score += 20;
    } else if (signals.timeSpentMinutes > 10 && signals.failedTestCases > 0) {
      score += 15;
    }

    // Compilation/runtime errors
    if (signals.hasCompilationError) score += 15;
    if (signals.hasRuntimeError) score += 15;

    // Multiple recent errors
    score += Math.min(signals.recentErrors.length * 5, 20);

    // Progress stalled
    if (signals.progressStalled) score += 10;

    return Math.min(score, 100);
  }, [signals]);

  return {
    signals,
    recordCodeChange,
    recordTestAttempt,
    recordCompilationError,
    recordRuntimeError,
    resetSession,
    clearStruggleFlag,
    calculateStruggleScore,
    isStruggling: calculateStruggleScore() >= 40,
    needsHint: calculateStruggleScore() >= 25,
  };
}
