import { useState, useEffect, useRef, useCallback } from "react";
import { motion } from "framer-motion";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Timer,
  Play,
  Pause,
  Square,
  RotateCcw,
  Save,
  Clock,
  Target,
  Flame,
  CheckCircle2,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MainLayout } from "@/components/layout/MainLayout";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { PomodoroTimer } from "@/components/timer/PomodoroTimer";

type TimerState = "idle" | "running" | "paused";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export default function StudyTimer() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const [timerState, setTimerState] = useState<TimerState>("idle");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [sessionTopic, setSessionTopic] = useState(() => {
    return searchParams.get("topic") || "";
  });
  const [todayStats, setTodayStats] = useState({ totalMinutes: 0, sessions: 0, pomodoros: 0 });
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState("pomodoro");
  const [isFocusMode, setIsFocusMode] = useState(false);
  
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const startTimeRef = useRef<number>(0);
  const pausedTimeRef = useRef<number>(0);

  // Fetch today's stats
  useEffect(() => {
    if (user) {
      fetchTodayStats();
    }
  }, [user]);

  const fetchTodayStats = async () => {
    if (!user) return;
    
    const today = new Date().toISOString().split("T")[0];
    
    try {
      const { data } = await supabase
        .from("study_progress")
        .select("hours_studied, notes")
        .eq("user_id", user.id)
        .eq("date", today);
      
      if (data && data.length > 0) {
        const totalHours = data.reduce((acc, p) => acc + Number(p.hours_studied), 0);
        const pomodoroCount = data.filter(p => p.notes?.includes("Pomodoro")).length;
        setTodayStats({
          totalMinutes: Math.round(totalHours * 60),
          sessions: data.length,
          pomodoros: pomodoroCount,
        });
      }
    } catch (error) {
      console.error("Error fetching today's stats:", error);
    }
  };

  // Timer logic
  useEffect(() => {
    if (timerState === "running") {
      intervalRef.current = setInterval(() => {
        const now = Date.now();
        const elapsed = Math.floor((now - startTimeRef.current + pausedTimeRef.current) / 1000);
        setElapsedSeconds(elapsed);
      }, 100);
    } else {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [timerState]);

  const formatTime = useCallback((seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hrs > 0) {
      return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
    }
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }, []);

  const handleStart = () => {
    if (timerState === "idle") {
      startTimeRef.current = Date.now();
      pausedTimeRef.current = 0;
    } else if (timerState === "paused") {
      startTimeRef.current = Date.now();
    }
    setTimerState("running");
  };

  const handlePause = () => {
    pausedTimeRef.current += Date.now() - startTimeRef.current;
    setTimerState("paused");
  };

  const handleStop = () => {
    setTimerState("idle");
  };

  const handleReset = () => {
    setTimerState("idle");
    setElapsedSeconds(0);
    pausedTimeRef.current = 0;
    startTimeRef.current = 0;
  };

  const handleSaveSession = async (minutes?: number, isPomodoro?: boolean) => {
    if (!user) {
      toast({
        title: "Not logged in",
        description: "Please sign in to save your study session.",
        variant: "destructive",
      });
      return;
    }

    const sessionMinutes = minutes || Math.floor(elapsedSeconds / 60);
    
    if (sessionMinutes < 1) {
      toast({
        title: "Session too short",
        description: "Study for at least 1 minute before saving.",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);
    const hoursStudied = sessionMinutes / 60;
    const today = new Date().toISOString().split("T")[0];

    try {
      const noteText = isPomodoro 
        ? `Pomodoro: ${sessionTopic || "Study session"}`
        : sessionTopic ? `Studied: ${sessionTopic}` : "Study session";

      const { error } = await supabase.from("study_progress").insert({
        user_id: user.id,
        date: today,
        hours_studied: hoursStudied,
        topics_completed: 0,
        notes: noteText,
      });

      if (error) throw error;

      toast({
        title: "Session saved!",
        description: `${sessionMinutes} minutes added to your progress.`,
      });

      if (!isPomodoro) {
        handleReset();
        setSessionTopic("");
      }
      
      fetchTodayStats();
    } catch (error) {
      console.error("Error saving session:", error);
      toast({
        title: "Failed to save",
        description: "Could not save your study session. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePomodoroComplete = (minutes: number, phase: string) => {
    if (phase === "work" && minutes >= 1) {
      handleSaveSession(minutes, true);
    }
  };

  const getMotivationalMessage = () => {
    const minutes = Math.floor(elapsedSeconds / 60);
    if (minutes < 5) return "Just getting started!";
    if (minutes < 15) return "Great focus! Keep it up!";
    if (minutes < 30) return "You're on fire! 🔥";
    if (minutes < 60) return "Amazing dedication!";
    return "You're a study machine! 💪";
  };

  // Hide layout in focus mode
  if (isFocusMode) {
    return (
      <PomodoroTimer
        topic={sessionTopic}
        onSessionComplete={handlePomodoroComplete}
        onFocusModeChange={setIsFocusMode}
      />
    );
  }

  return (
    <MainLayout>
      <div className="container mx-auto px-4 py-12">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="max-w-2xl mx-auto"
        >
          {/* Header */}
          <motion.div variants={itemVariants} className="text-center mb-12">
            <div className="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center mx-auto mb-6">
              <Timer className="w-8 h-8 text-primary-foreground" />
            </div>
            <h1 className="font-heading text-4xl font-bold mb-4">Study Timer</h1>
            <p className="text-muted-foreground text-lg">
              Track your study sessions and build consistent habits
            </p>
          </motion.div>

          {/* Today's Stats */}
          <motion.div variants={itemVariants} className="grid grid-cols-3 gap-4 mb-8">
            <Card variant="glass">
              <CardContent className="p-4 text-center">
                <Clock className="w-6 h-6 text-primary mx-auto mb-2" />
                <div className="text-2xl font-bold">{todayStats.totalMinutes}m</div>
                <div className="text-sm text-muted-foreground">Today's Study</div>
              </CardContent>
            </Card>
            <Card variant="glass">
              <CardContent className="p-4 text-center">
                <Flame className="w-6 h-6 text-accent mx-auto mb-2" />
                <div className="text-2xl font-bold">{todayStats.sessions}</div>
                <div className="text-sm text-muted-foreground">Sessions</div>
              </CardContent>
            </Card>
            <Card variant="glass">
              <CardContent className="p-4 text-center">
                <Zap className="w-6 h-6 text-orange-500 mx-auto mb-2" />
                <div className="text-2xl font-bold">{todayStats.pomodoros}</div>
                <div className="text-sm text-muted-foreground">Pomodoros</div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Topic Input (shared) */}
          <motion.div variants={itemVariants} className="mb-6">
            <Card variant="elevated">
              <CardContent className="p-4">
                <Label htmlFor="topic" className="text-sm text-muted-foreground">
                  What are you studying? (optional)
                </Label>
                <Input
                  id="topic"
                  placeholder="e.g., React Hooks, Machine Learning..."
                  value={sessionTopic}
                  onChange={(e) => setSessionTopic(e.target.value)}
                  className="mt-2"
                />
              </CardContent>
            </Card>
          </motion.div>

          {/* Timer Tabs */}
          <motion.div variants={itemVariants}>
            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="pomodoro" className="gap-2">
                  <Zap className="w-4 h-4" />
                  Pomodoro
                </TabsTrigger>
                <TabsTrigger value="stopwatch" className="gap-2">
                  <Timer className="w-4 h-4" />
                  Stopwatch
                </TabsTrigger>
              </TabsList>

              {/* Pomodoro Tab */}
              <TabsContent value="pomodoro">
                <PomodoroTimer
                  topic={sessionTopic}
                  onSessionComplete={handlePomodoroComplete}
                  onFocusModeChange={setIsFocusMode}
                />
              </TabsContent>

              {/* Stopwatch Tab */}
              <TabsContent value="stopwatch">
                <Card variant="glow">
                  <CardContent className="p-8">
                    {/* Timer */}
                    <div className="text-center mb-8">
                      <motion.div
                        className={cn(
                          "text-7xl md:text-8xl font-mono font-bold mb-4 transition-colors",
                          timerState === "running" && "text-primary",
                          timerState === "paused" && "text-yellow-500",
                          timerState === "idle" && elapsedSeconds > 0 && "text-accent"
                        )}
                        animate={timerState === "running" ? { scale: [1, 1.02, 1] } : {}}
                        transition={{ repeat: Infinity, duration: 2 }}
                      >
                        {formatTime(elapsedSeconds)}
                      </motion.div>
                      
                      {timerState === "running" && (
                        <motion.p
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="text-muted-foreground"
                        >
                          {getMotivationalMessage()}
                        </motion.p>
                      )}
                      
                      {timerState === "paused" && (
                        <p className="text-yellow-500">Paused</p>
                      )}
                    </div>

                    {/* Controls */}
                    <div className="flex justify-center gap-4">
                      {timerState === "idle" && elapsedSeconds === 0 && (
                        <Button
                          variant="gradient"
                          size="lg"
                          onClick={handleStart}
                          className="gap-2 min-w-32"
                        >
                          <Play className="w-5 h-5" />
                          Start
                        </Button>
                      )}

                      {timerState === "running" && (
                        <>
                          <Button
                            variant="secondary"
                            size="lg"
                            onClick={handlePause}
                            className="gap-2"
                          >
                            <Pause className="w-5 h-5" />
                            Pause
                          </Button>
                          <Button
                            variant="destructive"
                            size="lg"
                            onClick={handleStop}
                            className="gap-2"
                          >
                            <Square className="w-5 h-5" />
                            Stop
                          </Button>
                        </>
                      )}

                      {timerState === "paused" && (
                        <>
                          <Button
                            variant="gradient"
                            size="lg"
                            onClick={handleStart}
                            className="gap-2"
                          >
                            <Play className="w-5 h-5" />
                            Resume
                          </Button>
                          <Button
                            variant="destructive"
                            size="lg"
                            onClick={handleStop}
                            className="gap-2"
                          >
                            <Square className="w-5 h-5" />
                            Stop
                          </Button>
                        </>
                      )}

                      {timerState === "idle" && elapsedSeconds > 0 && (
                        <>
                          <Button
                            variant="gradient"
                            size="lg"
                            onClick={() => handleSaveSession()}
                            disabled={isSaving}
                            className="gap-2"
                          >
                            {isSaving ? (
                              <>Saving...</>
                            ) : (
                              <>
                                <Save className="w-5 h-5" />
                                Save Session
                              </>
                            )}
                          </Button>
                          <Button
                            variant="outline"
                            size="lg"
                            onClick={handleReset}
                            className="gap-2"
                          >
                            <RotateCcw className="w-5 h-5" />
                            Reset
                          </Button>
                        </>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </motion.div>

          {/* Tips */}
          <motion.div variants={itemVariants} className="mt-8">
            <Card variant="elevated">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Target className="w-5 h-5 text-primary" />
                  Study Tips
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3">
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">
                      <strong className="text-foreground">Pomodoro Technique:</strong> 25 minutes of focused work, then a 5-minute break
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">
                      <strong className="text-foreground">Focus Mode:</strong> Removes distractions for deep concentration
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-accent flex-shrink-0 mt-0.5" />
                    <span className="text-muted-foreground">
                      Stay hydrated and take regular breaks to maintain focus
                    </span>
                  </li>
                </ul>
              </CardContent>
            </Card>
          </motion.div>

          {/* Quick Actions */}
          <motion.div variants={itemVariants} className="mt-8 flex justify-center gap-4">
            <Button variant="outline" onClick={() => navigate("/dashboard")}>
              View Dashboard
            </Button>
            <Button variant="outline" onClick={() => navigate("/study-plan")}>
              Study Plans
            </Button>
          </motion.div>
        </motion.div>
      </div>
    </MainLayout>
  );
}
