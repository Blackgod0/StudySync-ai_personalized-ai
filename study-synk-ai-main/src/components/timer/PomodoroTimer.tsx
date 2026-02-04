import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  RotateCcw,
  Settings,
  Coffee,
  Brain,
  Zap,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  CheckCircle2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type PomodoroPhase = "work" | "shortBreak" | "longBreak";

interface PomodoroSettings {
  workDuration: number; // in minutes
  shortBreakDuration: number;
  longBreakDuration: number;
  longBreakInterval: number; // after how many work sessions
  autoStartBreaks: boolean;
  autoStartWork: boolean;
  soundEnabled: boolean;
}

interface PomodoroTimerProps {
  topic?: string;
  onSessionComplete?: (minutes: number, phase: PomodoroPhase) => void;
  onFocusModeChange?: (isFocused: boolean) => void;
}

const defaultSettings: PomodoroSettings = {
  workDuration: 25,
  shortBreakDuration: 5,
  longBreakDuration: 15,
  longBreakInterval: 4,
  autoStartBreaks: true,
  autoStartWork: false,
  soundEnabled: true,
};

const phaseColors = {
  work: "text-primary",
  shortBreak: "text-green-500",
  longBreak: "text-blue-500",
};

const phaseIcons = {
  work: Brain,
  shortBreak: Coffee,
  longBreak: Zap,
};

const phaseLabels = {
  work: "Focus Time",
  shortBreak: "Short Break",
  longBreak: "Long Break",
};

export function PomodoroTimer({ topic, onSessionComplete, onFocusModeChange }: PomodoroTimerProps) {
  const [settings, setSettings] = useState<PomodoroSettings>(() => {
    const saved = localStorage.getItem("pomodoroSettings");
    return saved ? { ...defaultSettings, ...JSON.parse(saved) } : defaultSettings;
  });
  
  const [phase, setPhase] = useState<PomodoroPhase>("work");
  const [isRunning, setIsRunning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(settings.workDuration * 60);
  const [completedPomodoros, setCompletedPomodoros] = useState(0);
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize audio
  useEffect(() => {
    audioRef.current = new Audio("data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdH2Onpybl5SQi3t0dX+KkZWWkoyDe3VydH2HkJWVko+JgXp0c3Z+h4+UlJKPiYF7dXR2fYaOk5OSj4mCe3Z0dn2Gjo+Sko+JgnxbdnZ9ho6PkpKPiYJ8XXZ2fYaOj5KSj4mCfF12dn2Gjo+Sko+Jgnxddnd9ho6PkpKPiIJ8XXZ3fYaOj5KSj4iCfF52d32Gjo+Sko+Ignxfdnd9ho6PkpKPiIJ8X3Z3fYaOj5GRj4iCfF92d32Gjo+RkY+Ignxfdnd9ho6PkZGPiIJ8X3Z3fYaOj5GRj4iCfF92d32Gjo+RkY+Ignxfdnd9ho6PkZGPh4J8X3Z3fYaOj5GRj4eCfF92d32Fjo+RkY+HgnxfdXd9hY6PkZGPh4J8X3V3fYWOj5GRj4eCfF91d32Fjo+RkY+Hgn1fdXd9hY6PkZGPh4J9X3V3fYWOj5CQj4eCfV91d32Fjo+QkI+Hgn1fdXd9hY6PkJCPh4J9X3V3fYWOj5CQj4eCfV91d32Fjo+QkI+Hgn1fdXd8hY6OkJCPh4J9X3V3fIWOjpCQj4eCfV91d3yFjo6QkI+Hgn1fdHd8hY6OkJCPh4J9YHR3fIWOjpCQjoeCfWB0d3yFjo6QkI6Hgn1gdHd8hY6OkJCOh4J9YHR3fIWOjpCQjoeCfWB0d3yEjo6QkI6Hgn1gdHd8hI6OkJCOh4J9YHR3fISNjpCQjoeCfWB0d3yEjY6QkI6Hgn1gdHd8hI2OkJCOh4J9YHR2fISNjpCQjoeCfWB0dnyEjY6Pj46Hgn1gdHZ8hI2Oj4+OhoJ9YHR2fISNjo+PjoaCfWB0dnyEjY6Pj46Ggn1gdHZ8hI2Oj4+OhoJ9YHR2fISNjo+PjoaCfWB0dnyEjY6Pj46Ggn1gc3Z7hI2Oj4+OhoJ9YHN2e4SNjo+PjoaCfWBzdnuEjY6Pj46Ggn1gc3Z7hI2Oj4+OhoJ9YHN2e4SNjo+PjoaCfWBzdnuEjY6Pj46Ggn1gc3Z7hI2Oj4+OhoJ9YHN2e4SNjo+PjoaCfWBzdnuEjY6Pj46Ggn1gc3Z7g42Oj4+OhoJ9YHN2e4ONjo+PjoaCfWBzdnuDjY6Pj46Ggn1gc3Z7g42Oj4+OhoJ9YHN2e4ONjo+PjoaCfWBzdnuDjY6Pj46Ggn1gc3Z7g42Nj4+OhoJ9YHN2e4ONjY+PjoaCfWBzdnuDjY2Pj46Ggn1gcnZ7g42Nj4+OhoJ9YHJ2e4ONjY+PjoaCfWBydnuDjY2Pj46Ggn1gcnZ7g42Nj4+NhoJ9YHJ2e4ONjY+PjYaCfWBydnuDjY2Pj42Ggn1gcnZ6g42Nj4+NhoJ9YHJ2eoONjY+PjYaCfWBydnqDjY2Pj42Ggn1gcnZ6g42Nj4+NhoJ9YHJ2eoONjY+PjYaCfWBydnqDjY2Pj42Ggn1gcnZ6g42Nj4+NhoJ9YHJ2eoONjY+PjYaCfWBydnqDjY2Oj42Ggn1gcnZ6g42NjY+NhoJ9YHJ2eoONjY2PjYaCfWBydnqCjY2Nj42Ggn1gcnZ6go2NjY+NhoJ9YHJ2eoKNjY2PjYaCfWBydnqCjY2Nj42Ggn1gcXZ6go2NjY+NhoJ9YHF2eoKNjY2PjYaCfWBxdnqCjY2Nj42Ggn1gcXZ6go2NjY+NhoJ9YHF2eoKMjY2PjYaCfWBxdnqCjI2Nj42Ggn1gcXZ6goyNjY+NhoJ9YHF2eoKMjY2OjYaCfWBxdnqCjI2Njo2Ggn1gcXZ5goyNjY6NhoJ9YHF2eYKMjY2OjYaCfWBxdnmCjI2Njo2Ggn1gcXZ5goyNjY6NhoJ9YHF2eYKMjI2OjYaCfWBxdnmCjIyNjo2Ggn1gcXZ5goyMjY6NhoJ9YHF2eYKMjI2OjYaCfWBxdnmCjIyNjo2GgX1gcXZ5goyMjY6NhoF9YHF2eYKMjI2OjYaBfWBxdnmCjIyNjo2GgX1gcXZ5goyMjY6NhoF9YHF2eYKMjI2OjYaBfWBxdnmBjIyNjo2GgX1gcXZ5gYyMjY6NhoF9YHF1eYGMjI2OjYaBfWBxdXmBjIyNjo2GgX1gcXV5gYyMjY6NhoF9YHF1eYGMjI2OjYaBfWBxdXmBjIyMjo2GgX1gcXV5gYyMjI6NhoF9YHF1eYGMjIyOjYaBfWBxdXmBjIyMjo2GgX1gcXV5gYyMjI6NhoF9YHF1eYGMjIyOjYaBfWBxdXmBjIyMjo2GgX1gcXV5gYyMjI6NhoF9YHF1eYGMjIyOjYaBfWBxdXmBjIyMjo2GgX1gcHV5gYyMjI6MhoF9YHB1eYGMjIyOjIaBfWBwdXmBjIyMjoyGgX1gcHV5gYyMjI6MhoF9YHB1eYGMjIyOjIaBfQ==");
  }, []);

  // Save settings to localStorage
  useEffect(() => {
    localStorage.setItem("pomodoroSettings", JSON.stringify(settings));
  }, [settings]);

  // Get duration for current phase
  const getPhaseDuration = useCallback((p: PomodoroPhase) => {
    switch (p) {
      case "work": return settings.workDuration * 60;
      case "shortBreak": return settings.shortBreakDuration * 60;
      case "longBreak": return settings.longBreakDuration * 60;
    }
  }, [settings]);

  // Reset timer when phase changes
  useEffect(() => {
    setSecondsLeft(getPhaseDuration(phase));
  }, [phase, getPhaseDuration]);

  // Timer logic
  useEffect(() => {
    if (isRunning && secondsLeft > 0) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((prev) => prev - 1);
      }, 1000);
    } else if (secondsLeft === 0 && isRunning) {
      handlePhaseComplete();
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isRunning, secondsLeft]);

  // Handle focus mode
  useEffect(() => {
    onFocusModeChange?.(isFocusMode);
    
    if (isFocusMode) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [isFocusMode, onFocusModeChange]);

  const playSound = () => {
    if (settings.soundEnabled && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }
  };

  const handlePhaseComplete = () => {
    setIsRunning(false);
    playSound();
    
    const completedMinutes = Math.round((getPhaseDuration(phase) - secondsLeft) / 60);
    onSessionComplete?.(completedMinutes, phase);

    if (phase === "work") {
      const newCompleted = completedPomodoros + 1;
      setCompletedPomodoros(newCompleted);
      
      // Determine next break type
      if (newCompleted % settings.longBreakInterval === 0) {
        setPhase("longBreak");
      } else {
        setPhase("shortBreak");
      }
      
      if (settings.autoStartBreaks) {
        setTimeout(() => setIsRunning(true), 1000);
      }
    } else {
      setPhase("work");
      if (settings.autoStartWork) {
        setTimeout(() => setIsRunning(true), 1000);
      }
    }
  };

  const toggleTimer = () => {
    setIsRunning(!isRunning);
  };

  const resetTimer = () => {
    setIsRunning(false);
    setSecondsLeft(getPhaseDuration(phase));
  };

  const skipPhase = () => {
    handlePhaseComplete();
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const progress = ((getPhaseDuration(phase) - secondsLeft) / getPhaseDuration(phase)) * 100;
  const PhaseIcon = phaseIcons[phase];

  const timerContent = (
    <div className={cn(
      "flex flex-col items-center justify-center",
      isFocusMode && "min-h-screen"
    )}>
      {/* Phase Indicator */}
      <motion.div
        key={phase}
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn("flex items-center gap-2 mb-6", phaseColors[phase])}
      >
        <PhaseIcon className="w-6 h-6" />
        <span className="text-lg font-medium">{phaseLabels[phase]}</span>
      </motion.div>

      {/* Topic display */}
      {topic && phase === "work" && (
        <p className="text-muted-foreground mb-4 text-center">
          Studying: <span className="font-medium text-foreground">{topic}</span>
        </p>
      )}

      {/* Circular Progress Timer */}
      <div className="relative w-64 h-64 md:w-80 md:h-80 mb-8">
        <svg className="w-full h-full transform -rotate-90">
          <circle
            cx="50%"
            cy="50%"
            r="45%"
            className="stroke-secondary fill-none"
            strokeWidth="8"
          />
          <motion.circle
            cx="50%"
            cy="50%"
            r="45%"
            className={cn(
              "fill-none",
              phase === "work" && "stroke-primary",
              phase === "shortBreak" && "stroke-green-500",
              phase === "longBreak" && "stroke-blue-500"
            )}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={`${2 * Math.PI * 45}%`}
            strokeDashoffset={`${2 * Math.PI * 45 * (1 - progress / 100)}%`}
            initial={{ strokeDashoffset: `${2 * Math.PI * 45}%` }}
            animate={{ strokeDashoffset: `${2 * Math.PI * 45 * (1 - progress / 100)}%` }}
            transition={{ duration: 0.5 }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <motion.span
            className={cn("text-6xl md:text-7xl font-mono font-bold", phaseColors[phase])}
            animate={isRunning ? { scale: [1, 1.02, 1] } : {}}
            transition={{ repeat: Infinity, duration: 2 }}
          >
            {formatTime(secondsLeft)}
          </motion.span>
          {isRunning && (
            <motion.span
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="text-sm text-muted-foreground mt-2"
            >
              {phase === "work" ? "Stay focused!" : "Take a break!"}
            </motion.span>
          )}
        </div>
      </div>

      {/* Pomodoro Count */}
      <div className="flex items-center gap-2 mb-6">
        {Array.from({ length: settings.longBreakInterval }).map((_, i) => (
          <div
            key={i}
            className={cn(
              "w-3 h-3 rounded-full transition-colors",
              i < (completedPomodoros % settings.longBreakInterval)
                ? "bg-primary"
                : "bg-secondary"
            )}
          />
        ))}
        <span className="text-sm text-muted-foreground ml-2">
          {completedPomodoros} pomodoro{completedPomodoros !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4">
        <Button
          variant="outline"
          size="icon"
          onClick={resetTimer}
          className="h-12 w-12"
        >
          <RotateCcw className="w-5 h-5" />
        </Button>
        
        <Button
          variant="gradient"
          size="lg"
          onClick={toggleTimer}
          className="h-16 w-16 rounded-full"
        >
          {isRunning ? (
            <Pause className="w-6 h-6" />
          ) : (
            <Play className="w-6 h-6 ml-1" />
          )}
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={skipPhase}
          className="h-12 w-12"
        >
          <CheckCircle2 className="w-5 h-5" />
        </Button>
      </div>

      {/* Quick Actions */}
      <div className="flex items-center gap-3 mt-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setSettings(s => ({ ...s, soundEnabled: !s.soundEnabled }))}
          className="gap-2"
        >
          {settings.soundEnabled ? (
            <Volume2 className="w-4 h-4" />
          ) : (
            <VolumeX className="w-4 h-4" />
          )}
        </Button>

        <Dialog open={showSettings} onOpenChange={setShowSettings}>
          <DialogTrigger asChild>
            <Button variant="ghost" size="sm" className="gap-2">
              <Settings className="w-4 h-4" />
              Settings
            </Button>
          </DialogTrigger>
          <DialogContent className="bg-background">
            <DialogHeader>
              <DialogTitle>Pomodoro Settings</DialogTitle>
            </DialogHeader>
            <div className="space-y-6 py-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Work Duration</Label>
                  <span className="text-sm font-medium">{settings.workDuration} min</span>
                </div>
                <Slider
                  value={[settings.workDuration]}
                  onValueChange={([v]) => setSettings(s => ({ ...s, workDuration: v }))}
                  min={5}
                  max={60}
                  step={5}
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Short Break</Label>
                  <span className="text-sm font-medium">{settings.shortBreakDuration} min</span>
                </div>
                <Slider
                  value={[settings.shortBreakDuration]}
                  onValueChange={([v]) => setSettings(s => ({ ...s, shortBreakDuration: v }))}
                  min={1}
                  max={15}
                  step={1}
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Long Break</Label>
                  <span className="text-sm font-medium">{settings.longBreakDuration} min</span>
                </div>
                <Slider
                  value={[settings.longBreakDuration]}
                  onValueChange={([v]) => setSettings(s => ({ ...s, longBreakDuration: v }))}
                  min={5}
                  max={30}
                  step={5}
                />
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Long Break After</Label>
                  <span className="text-sm font-medium">{settings.longBreakInterval} pomodoros</span>
                </div>
                <Slider
                  value={[settings.longBreakInterval]}
                  onValueChange={([v]) => setSettings(s => ({ ...s, longBreakInterval: v }))}
                  min={2}
                  max={6}
                  step={1}
                />
              </div>

              <div className="space-y-4 pt-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="auto-breaks">Auto-start breaks</Label>
                  <Switch
                    id="auto-breaks"
                    checked={settings.autoStartBreaks}
                    onCheckedChange={(v) => setSettings(s => ({ ...s, autoStartBreaks: v }))}
                  />
                </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="auto-work">Auto-start work sessions</Label>
                  <Switch
                    id="auto-work"
                    checked={settings.autoStartWork}
                    onCheckedChange={(v) => setSettings(s => ({ ...s, autoStartWork: v }))}
                  />
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        <Button
          variant="ghost"
          size="sm"
          onClick={() => setIsFocusMode(!isFocusMode)}
          className="gap-2"
        >
          {isFocusMode ? (
            <Minimize2 className="w-4 h-4" />
          ) : (
            <Maximize2 className="w-4 h-4" />
          )}
          {isFocusMode ? "Exit Focus" : "Focus Mode"}
        </Button>
      </div>

      {/* Phase Selector */}
      {!isRunning && (
        <div className="flex items-center gap-2 mt-6">
          {(["work", "shortBreak", "longBreak"] as PomodoroPhase[]).map((p) => {
            const Icon = phaseIcons[p];
            return (
              <Button
                key={p}
                variant={phase === p ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setPhase(p);
                  setSecondsLeft(getPhaseDuration(p));
                }}
                className="gap-2"
              >
                <Icon className="w-4 h-4" />
                {phaseLabels[p]}
              </Button>
            );
          })}
        </div>
      )}
    </div>
  );

  // Focus Mode Overlay
  if (isFocusMode) {
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-background flex items-center justify-center"
        >
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setIsFocusMode(false)}
            className="absolute top-4 right-4"
          >
            <X className="w-6 h-6" />
          </Button>
          {timerContent}
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <Card variant="glow">
      <CardContent className="p-8">
        {timerContent}
      </CardContent>
    </Card>
  );
}
