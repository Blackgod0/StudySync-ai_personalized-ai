import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Calendar, RefreshCw, Sparkles, Clock, CheckCircle2, Flame, BookOpen, Target, RefreshCcw, Lightbulb, BarChart3 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { DayScheduleCard } from "./DayScheduleCard";
import { PlanSuggestions } from "./PlanSuggestions";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";

interface ResourceLink {
  title: string;
  url: string;
  type: "documentation" | "tutorial" | "article" | "video" | "course" | string;
}

interface StudySchedule {
  id: string;
  study_plan_id: string;
  day_number: number;
  day_date: string;
  topic: string;
  description: string | null;
  duration_minutes: number;
  is_completed: boolean;
  segment_type?: string;
  priority_weight?: number;
  resource_links?: ResourceLink[];
  reminder_time?: string | null;
  reminder_sent?: boolean;
}

interface StudyPlan {
  id: string;
  subject: string;
  current_level: string;
  target_goal: string;
  weekly_hours: number;
  learning_style: string;
  challenges: string | null;
  exam_date?: string | null;
  weak_topics?: string[] | null;
  attention_span?: number | null;
  goal_type?: string | null;
  revision_frequency?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  daily_hours?: number | null;
}

interface WeeklyScheduleProps {
  studyPlan: StudyPlan;
  onScheduleGenerated?: () => void;
}

interface PlanSuggestion {
  id: string;
  study_plan_id: string;
  suggestion_type: string;
  reason: string;
  details: Record<string, unknown>;
  is_applied: boolean;
  is_dismissed: boolean;
  created_at: string;
}

export function WeeklySchedule({ studyPlan, onScheduleGenerated }: WeeklyScheduleProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [schedules, setSchedules] = useState<StudySchedule[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [suggestions, setSuggestions] = useState<PlanSuggestion[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  useEffect(() => {
    fetchSchedules();
    fetchSuggestions();
  }, [studyPlan.id]);

  const fetchSchedules = async () => {
    try {
      const { data, error } = await supabase
        .from("study_schedules")
        .select("*")
        .eq("study_plan_id", studyPlan.id)
        .order("day_number", { ascending: true });

      if (error) throw error;
      // Map the data to our interface, handling JSONB resource_links
      const mappedSchedules: StudySchedule[] = (data || []).map((item: any) => ({
        ...item,
        resource_links: Array.isArray(item.resource_links) ? item.resource_links : [],
      }));
      setSchedules(mappedSchedules);
    } catch (error: any) {
      console.error("Error fetching schedules:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSuggestions = async () => {
    try {
      const { data, error } = await supabase
        .from("plan_suggestions")
        .select("*")
        .eq("study_plan_id", studyPlan.id)
        .eq("is_applied", false)
        .eq("is_dismissed", false)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setSuggestions((data as PlanSuggestion[]) || []);
    } catch (error: any) {
      console.error("Error fetching suggestions:", error);
    }
  };

  const analyzePerformance = async () => {
    if (!user) return;
    setIsAnalyzing(true);

    try {
      const response = await supabase.functions.invoke("analyze-performance", {
        body: { studyPlanId: studyPlan.id },
      });

      if (response.data?.error) {
        toast({
          title: "Analysis Failed",
          description: response.data.error,
          variant: "destructive",
        });
        return;
      }

      if (response.error) throw response.error;

      const newSuggestions = response.data?.suggestions || [];
      setSuggestions(newSuggestions);

      if (newSuggestions.length > 0) {
        toast({
          title: "Analysis Complete",
          description: `Found ${newSuggestions.length} suggestion${newSuggestions.length > 1 ? 's' : ''} to improve your study plan.`,
        });
      } else {
        toast({
          title: "Great job!",
          description: "Your performance looks good. No adjustments needed right now.",
        });
      }
    } catch (error: any) {
      console.error("Error analyzing performance:", error);
      toast({
        title: "Analysis failed",
        description: error.message || "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const generateSchedule = async () => {
    if (!user) return;
    setIsGenerating(true);

    try {
      // Delete existing schedules for this plan
      await supabase
        .from("study_schedules")
        .delete()
        .eq("study_plan_id", studyPlan.id);

      const response = await supabase.functions.invoke("generate-schedule", {
        body: {
          studyPlanId: studyPlan.id,
          subject: studyPlan.subject,
          currentLevel: studyPlan.current_level,
          targetGoal: studyPlan.target_goal,
          weeklyHours: studyPlan.weekly_hours,
          learningStyle: studyPlan.learning_style,
          challenges: studyPlan.challenges,
          // Enhanced inputs
          examDate: studyPlan.exam_date,
          weakTopics: studyPlan.weak_topics,
          attentionSpan: studyPlan.attention_span,
          goalType: studyPlan.goal_type,
          revisionFrequency: studyPlan.revision_frequency,
          // Date range inputs
          startDate: studyPlan.start_date,
          endDate: studyPlan.end_date,
          dailyHours: studyPlan.daily_hours,
        },
      });

      // Check for rate limit or other errors in response
      if (response.data?.error) {
        toast({
          title: "Generation Failed",
          description: response.data.error,
          variant: "destructive",
        });
        setIsGenerating(false);
        return;
      }

      if (response.error) throw response.error;

      // Calculate total days for display
      const totalDays = studyPlan.start_date && studyPlan.end_date
        ? Math.ceil((new Date(studyPlan.end_date).getTime() - new Date(studyPlan.start_date).getTime()) / (1000 * 60 * 60 * 24)) + 1
        : 7;

      toast({
        title: "Schedule Generated!",
        description: `Your AI-powered ${totalDays}-day schedule with resources is ready.`,
      });

      fetchSchedules();
      onScheduleGenerated?.();
    } catch (error: any) {
      console.error("Error generating schedule:", error);
      toast({
        title: "Failed to generate schedule",
        description: error.message || "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleComplete = async (scheduleId: string, currentStatus: boolean) => {
    try {
      const { error } = await supabase
        .from("study_schedules")
        .update({ is_completed: !currentStatus })
        .eq("id", scheduleId);

      if (error) throw error;

      setSchedules((prev) =>
        prev.map((s) =>
          s.id === scheduleId ? { ...s, is_completed: !currentStatus } : s
        )
      );
    } catch (error: any) {
      toast({
        title: "Error updating status",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const completedCount = schedules.filter((s) => s.is_completed).length;
  const progressPercent = schedules.length > 0 ? (completedCount / schedules.length) * 100 : 0;
  const totalMinutes = schedules.reduce((acc, s) => acc + s.duration_minutes, 0);
  const completedMinutes = schedules
    .filter((s) => s.is_completed)
    .reduce((acc, s) => acc + s.duration_minutes, 0);

  // Count segment types
  const segmentCounts = {
    learning: schedules.filter((s) => s.segment_type === "learning").length,
    practice: schedules.filter((s) => s.segment_type === "practice").length,
    revision: schedules.filter((s) => s.segment_type === "revision").length,
  };

  // Calculate streak of consecutive completed days
  const calculateStreak = () => {
    if (schedules.length === 0) return 0;
    
    // Sort by day_date ascending
    const sortedSchedules = [...schedules].sort(
      (a, b) => new Date(a.day_date).getTime() - new Date(b.day_date).getTime()
    );
    
    let streak = 0;
    let currentStreak = 0;
    
    for (let i = 0; i < sortedSchedules.length; i++) {
      if (sortedSchedules[i].is_completed) {
        currentStreak++;
        streak = Math.max(streak, currentStreak);
      } else {
        // Check if this incomplete day is today or in the future
        const dayDate = new Date(sortedSchedules[i].day_date);
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        if (dayDate < today) {
          // Past incomplete day breaks the streak
          currentStreak = 0;
        }
        // Future/today incomplete days don't break streak
      }
    }
    
    return currentStreak;
  };

  const currentStreak = calculateStreak();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header with Stats */}
      <Card variant="glass">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              Weekly Study Schedule
            </CardTitle>
            <div className="flex items-center gap-2">
              {schedules.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={analyzePerformance}
                  disabled={isAnalyzing}
                  className="gap-2"
                >
                  {isAnalyzing ? (
                    <>
                      <BarChart3 className="w-4 h-4 animate-pulse" />
                      Analyzing...
                    </>
                  ) : (
                    <>
                      <BarChart3 className="w-4 h-4" />
                      Analyze
                    </>
                  )}
                </Button>
              )}
              <Button
                variant={schedules.length > 0 ? "outline" : "gradient"}
                size="sm"
                onClick={generateSchedule}
                disabled={isGenerating}
                className="gap-2"
              >
                {isGenerating ? (
                  <>
                    <Sparkles className="w-4 h-4 animate-spin" />
                    Generating...
                  </>
                ) : schedules.length > 0 ? (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    Regenerate
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" />
                    Generate Schedule
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardHeader>
        {schedules.length > 0 && (
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Weekly Progress</span>
                <span className="font-medium">
                  {completedCount} of {schedules.length} days completed
                </span>
              </div>
              <Progress value={progressPercent} className="h-2" />
              
              {/* Segment Distribution */}
              <div className="flex items-center gap-2 flex-wrap">
                {segmentCounts.learning > 0 && (
                  <Badge variant="secondary" className="gap-1 bg-blue-500/10 text-blue-600 border-blue-500/20">
                    <BookOpen className="w-3 h-3" />
                    {segmentCounts.learning} Learning
                  </Badge>
                )}
                {segmentCounts.practice > 0 && (
                  <Badge variant="secondary" className="gap-1 bg-green-500/10 text-green-600 border-green-500/20">
                    <Target className="w-3 h-3" />
                    {segmentCounts.practice} Practice
                  </Badge>
                )}
                {segmentCounts.revision > 0 && (
                  <Badge variant="secondary" className="gap-1 bg-purple-500/10 text-purple-600 border-purple-500/20">
                    <RefreshCcw className="w-3 h-3" />
                    {segmentCounts.revision} Revision
                  </Badge>
                )}
              </div>

              <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
                <div className="flex items-center gap-1">
                  <Clock className="w-4 h-4" />
                  <span>
                    {completedMinutes} / {totalMinutes} min studied
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  <span>{Math.round(progressPercent)}% complete</span>
                </div>
                {currentStreak > 0 && (
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="flex items-center gap-1"
                  >
                    <Flame className="w-4 h-4 text-orange-500" />
                    <span className="font-medium text-orange-500">
                      {currentStreak} day streak!
                    </span>
                  </motion.div>
                )}
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* AI Suggestions */}
      {schedules.length > 0 && (
        <PlanSuggestions
          studyPlanId={studyPlan.id}
          suggestions={suggestions}
          onRefresh={fetchSuggestions}
          isLoading={isAnalyzing}
        />
      )}

      {/* Schedule List */}
      {schedules.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center py-12"
        >
          <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mx-auto mb-4">
            <Calendar className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="font-heading text-lg font-semibold mb-2">
            No Schedule Yet
          </h3>
          <p className="text-muted-foreground mb-4">
            Generate an AI-powered study schedule tailored to your goals
          </p>
          <Button
            variant="gradient"
            onClick={generateSchedule}
            disabled={isGenerating}
            className="gap-2"
          >
            {isGenerating ? (
              <>
                <Sparkles className="w-4 h-4 animate-spin" />
                Generating Schedule...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Generate My Schedule
              </>
            )}
          </Button>
        </motion.div>
      ) : (
        <div className="space-y-3">
          {schedules.map((schedule) => (
            <DayScheduleCard
              key={schedule.id}
              scheduleId={schedule.id}
              dayNumber={schedule.day_number}
              date={schedule.day_date}
              topic={schedule.topic}
              description={schedule.description}
              durationMinutes={schedule.duration_minutes}
              isCompleted={schedule.is_completed}
              onToggleComplete={() => toggleComplete(schedule.id, schedule.is_completed)}
              subject={studyPlan.subject}
              learningStyle={studyPlan.learning_style}
              segmentType={schedule.segment_type}
              priorityWeight={schedule.priority_weight}
              resourceLinks={schedule.resource_links}
              reminderTime={schedule.reminder_time}
            />
          ))}
        </div>
      )}
    </div>
  );
}
