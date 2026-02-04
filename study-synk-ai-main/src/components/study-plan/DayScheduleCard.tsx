import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Clock,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  Sparkles,
  BookOpen,
  Link2,
  Lightbulb,
  Play,
  Target,
  RefreshCcw,
  Star,
  Video,
  GraduationCap,
  Bell,
  BellOff,
  AlertTriangle,
  CheckCircle,
  Code,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { format, isToday, isPast, isFuture } from "date-fns";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useStudyReminders } from "@/hooks/use-study-reminders";

interface TopicResource {
  title: string;
  url: string;
  type: string;
}

interface CoreConcept {
  title: string;
  explanation: string;
}

interface PracticalExample {
  title: string;
  description: string;
  code?: string;
}

interface TopicExplanation {
  introduction: string;
  coreConcepts: CoreConcept[];
  practicalExamples: PracticalExample[];
  commonMistakes: string[];
  bestPractices: string[];
  learningSuggestions: string;
  keyTakeaways: string[];
  resources: TopicResource[];
  // Legacy field for backward compatibility
  explanation?: string;
}

interface DayScheduleCardProps {
  scheduleId: string;
  dayNumber: number;
  date: string;
  topic: string;
  description: string | null;
  durationMinutes: number;
  isCompleted: boolean;
  onToggleComplete: () => void;
  subject?: string;
  learningStyle?: string;
  segmentType?: string;
  priorityWeight?: number;
  resourceLinks?: TopicResource[];
  reminderTime?: string | null;
}

export function DayScheduleCard({
  scheduleId,
  dayNumber,
  date,
  topic,
  description,
  durationMinutes,
  isCompleted,
  onToggleComplete,
  subject = "General",
  learningStyle = "visual",
  segmentType = "learning",
  priorityWeight = 1,
  resourceLinks = [],
  reminderTime = null,
}: DayScheduleCardProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuth();
  const { setReminderTime, clearReminder, notificationPermission, requestNotificationPermission } = useStudyReminders();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [explanation, setExplanation] = useState<TopicExplanation | null>(null);
  const [studyMinutes, setStudyMinutes] = useState(0);
  const [hasReminder, setHasReminder] = useState(!!reminderTime);

  // Fetch study time for this topic
  useEffect(() => {
    if (user && topic) {
      fetchStudyTime();
    }
  }, [user, topic]);

  const fetchStudyTime = async () => {
    if (!user) return;

    try {
      // Search for study progress entries that contain this topic in notes
      const { data } = await supabase
        .from("study_progress")
        .select("hours_studied, notes")
        .eq("user_id", user.id)
        .ilike("notes", `%${topic}%`);

      if (data && data.length > 0) {
        const totalHours = data.reduce((acc, p) => acc + Number(p.hours_studied || 0), 0);
        setStudyMinutes(Math.round(totalHours * 60));
      }
    } catch (error) {
      console.error("Error fetching study time:", error);
    }
  };

  const progressPercent = Math.min((studyMinutes / durationMinutes) * 100, 100);

  const dateObj = new Date(date);
  const isCurrentDay = isToday(dateObj);
  const isPastDay = isPast(dateObj) && !isToday(dateObj);

  const handleCardClick = async (e: React.MouseEvent) => {
    // Prevent toggle if clicking on checkbox
    if ((e.target as HTMLElement).closest('[role="checkbox"]')) {
      return;
    }

    if (!isExpanded && !explanation) {
      setIsExpanded(true);
      await generateExplanation();
    } else {
      setIsExpanded(!isExpanded);
    }
  };

  const generateExplanation = async () => {
    setIsLoading(true);
    try {
      const response = await supabase.functions.invoke("explain-topic", {
        body: {
          topic,
          subject,
          learningStyle,
        },
      });

      // Check if response contains an error message (rate limit, payment required, etc.)
      if (response.data?.error) {
        toast({
          title: "Rate Limit Reached",
          description: response.data.error,
          variant: "destructive",
        });
        setIsExpanded(false);
        return;
      }

      if (response.error) throw response.error;

      setExplanation(response.data as TopicExplanation);
    } catch (error: any) {
      console.error("Error generating explanation:", error);
      toast({
        title: "Failed to generate explanation",
        description: error.message || "Please try again later.",
        variant: "destructive",
      });
      setIsExpanded(false);
    } finally {
      setIsLoading(false);
    }
  };

  const getResourceIcon = (type: string) => {
    switch (type) {
      case "documentation":
        return <BookOpen className="w-4 h-4" />;
      case "tutorial":
        return <Lightbulb className="w-4 h-4" />;
      case "video":
        return <Video className="w-4 h-4" />;
      case "course":
        return <GraduationCap className="w-4 h-4" />;
      default:
        return <Link2 className="w-4 h-4" />;
    }
  };

  const getResourceBadgeColor = (type: string) => {
    switch (type) {
      case "documentation":
        return "bg-blue-500/20 text-blue-500";
      case "tutorial":
        return "bg-green-500/20 text-green-500";
      case "video":
        return "bg-red-500/20 text-red-500";
      case "course":
        return "bg-purple-500/20 text-purple-500";
      default:
        return "bg-orange-500/20 text-orange-500";
    }
  };

  const getSegmentInfo = (type: string) => {
    switch (type) {
      case "learning":
        return { icon: BookOpen, color: "text-blue-500", bg: "bg-blue-500/10", label: "Learning" };
      case "practice":
        return { icon: Target, color: "text-green-500", bg: "bg-green-500/10", label: "Practice" };
      case "revision":
        return { icon: RefreshCcw, color: "text-purple-500", bg: "bg-purple-500/10", label: "Revision" };
      default:
        return { icon: BookOpen, color: "text-blue-500", bg: "bg-blue-500/10", label: "Learning" };
    }
  };

  const segmentInfo = getSegmentInfo(segmentType);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: dayNumber * 0.05 }}
    >
      <Card
        variant={isCurrentDay ? "glow" : isCompleted ? "glass" : "default"}
        className={cn(
          "transition-all duration-300 cursor-pointer hover:shadow-lg",
          isCurrentDay && "ring-2 ring-primary/50",
          isCompleted && "opacity-80",
          isExpanded && "ring-2 ring-primary/30"
        )}
        onClick={handleCardClick}
      >
        <CardContent className="p-4">
          <div className="flex items-start gap-4">
            {/* Checkbox */}
            <div className="pt-1" onClick={(e) => e.stopPropagation()}>
              <Checkbox
                checked={isCompleted}
                onCheckedChange={onToggleComplete}
                className="h-5 w-5"
              />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span
                  className={cn(
                    "text-xs font-semibold px-2 py-0.5 rounded-full",
                    isCurrentDay
                      ? "bg-primary text-primary-foreground"
                      : isPastDay
                      ? isCompleted
                        ? "bg-green-500/20 text-green-500"
                        : "bg-destructive/20 text-destructive"
                      : "bg-secondary text-muted-foreground"
                  )}
                >
                  Day {dayNumber}
                </span>
                {/* Segment Type Badge */}
                <Badge variant="outline" className={cn("text-xs gap-1", segmentInfo.bg, segmentInfo.color, "border-0")}>
                  <segmentInfo.icon className="w-3 h-3" />
                  {segmentInfo.label}
                </Badge>
                {/* Priority Stars */}
                {priorityWeight > 1 && (
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: Math.min(priorityWeight, 5) }).map((_, i) => (
                      <Star key={i} className="w-3 h-3 fill-yellow-500 text-yellow-500" />
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Calendar className="w-3 h-3" />
                  <span>{format(dateObj, "EEE, MMM d")}</span>
                </div>
                {isCurrentDay && (
                  <span className="text-xs font-medium text-primary animate-pulse">
                    Today
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <h4
                  className={cn(
                    "font-medium mb-1",
                    isCompleted && "line-through text-muted-foreground"
                  )}
                >
                  {topic}
                </h4>
                <div className="flex items-center gap-2">
                  {/* Reminder Bell */}
                  {!isCompleted && !isPastDay && (
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (notificationPermission !== "granted") {
                          const granted = await requestNotificationPermission();
                          if (!granted) return;
                        }
                        if (hasReminder) {
                          await clearReminder(scheduleId);
                          setHasReminder(false);
                        } else {
                          const success = await setReminderTime(scheduleId, date);
                          if (success) setHasReminder(true);
                        }
                      }}
                      className={cn(
                        "p-1.5 rounded-lg transition-colors",
                        hasReminder 
                          ? "text-primary bg-primary/10 hover:bg-primary/20" 
                          : "text-muted-foreground hover:text-primary hover:bg-primary/10"
                      )}
                      title={hasReminder ? "Remove reminder" : "Set reminder"}
                    >
                      {hasReminder ? (
                        <Bell className="w-4 h-4" />
                      ) : (
                        <BellOff className="w-4 h-4" />
                      )}
                    </button>
                  )}
                  <ChevronDown
                    className={cn(
                      "w-5 h-5 text-muted-foreground transition-transform duration-200",
                      isExpanded && "rotate-180"
                    )}
                  />
                </div>
              </div>

              {description && (
                <p className="text-sm text-muted-foreground line-clamp-2">
                  {description}
                </p>
              )}

              <div className="flex items-center gap-4 mt-3 flex-wrap">
                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Clock className="w-3 h-3" />
                  <span>{studyMinutes} / {durationMinutes} min</span>
                </div>
                {isCompleted && (
                  <div className="flex items-center gap-1 text-xs text-green-500">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>Completed</span>
                  </div>
                )}
                {resourceLinks.length > 0 && (
                  <div className="flex items-center gap-1 text-xs text-accent">
                    <Link2 className="w-3 h-3" />
                    <span>{resourceLinks.length} resources</span>
                  </div>
                )}
                <div className="flex items-center gap-1 text-xs text-primary">
                  <Sparkles className="w-3 h-3" />
                  <span>Tap for AI explanation</span>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mt-3">
                <Progress 
                  value={progressPercent} 
                  className="h-1.5" 
                />
                {studyMinutes > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {Math.round(progressPercent)}% of planned study time
                  </p>
                )}
              </div>

              {/* Pre-loaded Resource Links (shown before expansion) */}
              {resourceLinks.length > 0 && !isExpanded && (
                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  {resourceLinks.slice(0, 3).map((resource, index) => (
                    <a
                      key={index}
                      href={resource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className={cn(
                        "text-xs px-2 py-1 rounded-full flex items-center gap-1 hover:opacity-80 transition-opacity",
                        getResourceBadgeColor(resource.type)
                      )}
                    >
                      {getResourceIcon(resource.type)}
                      <span className="truncate max-w-[120px]">{resource.title}</span>
                    </a>
                  ))}
                  {resourceLinks.length > 3 && (
                    <span className="text-xs text-muted-foreground">+{resourceLinks.length - 3} more</span>
                  )}
                </div>
              )}

              {/* Expanded Content */}
              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.3 }}
                    className="overflow-hidden"
                  >
                    <div className="mt-4 pt-4 border-t border-border space-y-4">
                      {isLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <LoadingSpinner size="md" />
                          <span className="ml-2 text-sm text-muted-foreground">
                            Generating comprehensive explanation...
                          </span>
                        </div>
                      ) : explanation ? (
                        <>
                          {/* Introduction / Topic Explanation */}
                          <div>
                            <h5 className="text-sm font-semibold flex items-center gap-2 mb-2">
                              <BookOpen className="w-4 h-4 text-primary" />
                              Topic Explanation
                            </h5>
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              {explanation.introduction || explanation.explanation}
                            </p>
                          </div>

                          {/* Core Concepts */}
                          {explanation.coreConcepts && explanation.coreConcepts.length > 0 && (
                            <div>
                              <h5 className="text-sm font-semibold flex items-center gap-2 mb-3">
                                <Target className="w-4 h-4 text-blue-500" />
                                Core Concepts
                              </h5>
                              <div className="space-y-3">
                                {explanation.coreConcepts.map((concept, index) => (
                                  <div
                                    key={index}
                                    className="p-3 rounded-lg bg-blue-500/5 border border-blue-500/20"
                                  >
                                    <h6 className="text-sm font-medium text-blue-400 mb-1">
                                      {concept.title}
                                    </h6>
                                    <p className="text-sm text-muted-foreground">
                                      {concept.explanation}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Key Takeaways */}
                          {explanation.keyTakeaways && explanation.keyTakeaways.length > 0 && (
                            <div>
                              <h5 className="text-sm font-semibold flex items-center gap-2 mb-2">
                                <Lightbulb className="w-4 h-4 text-yellow-500" />
                                Key Takeaways
                              </h5>
                              <ul className="space-y-1">
                                {explanation.keyTakeaways.map((takeaway, index) => (
                                  <li
                                    key={index}
                                    className="text-sm text-muted-foreground flex items-start gap-2"
                                  >
                                    <span className="text-primary mt-1">•</span>
                                    {takeaway}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Practical Examples */}
                          {explanation.practicalExamples && explanation.practicalExamples.length > 0 && (
                            <div>
                              <h5 className="text-sm font-semibold flex items-center gap-2 mb-3">
                                <Code className="w-4 h-4 text-accent" />
                                Practical Examples
                              </h5>
                              <div className="space-y-3">
                                {explanation.practicalExamples.map((example, index) => (
                                  <div
                                    key={index}
                                    className="p-3 rounded-lg bg-accent/5 border border-accent/20"
                                  >
                                    <h6 className="text-sm font-medium text-accent mb-1">
                                      {example.title}
                                    </h6>
                                    <p className="text-sm text-muted-foreground mb-2">
                                      {example.description}
                                    </p>
                                    {example.code && (
                                      <pre className="text-xs bg-background/80 p-2 rounded border border-border overflow-x-auto">
                                        <code>{example.code}</code>
                                      </pre>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Common Mistakes */}
                          {explanation.commonMistakes && explanation.commonMistakes.length > 0 && (
                            <div>
                              <h5 className="text-sm font-semibold flex items-center gap-2 mb-2">
                                <AlertTriangle className="w-4 h-4 text-orange-500" />
                                Common Mistakes to Avoid
                              </h5>
                              <ul className="space-y-1">
                                {explanation.commonMistakes.map((mistake, index) => (
                                  <li
                                    key={index}
                                    className="text-sm text-muted-foreground flex items-start gap-2"
                                  >
                                    <span className="text-orange-500 mt-1">✗</span>
                                    {mistake}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Best Practices */}
                          {explanation.bestPractices && explanation.bestPractices.length > 0 && (
                            <div>
                              <h5 className="text-sm font-semibold flex items-center gap-2 mb-2">
                                <CheckCircle className="w-4 h-4 text-green-500" />
                                Best Practices
                              </h5>
                              <ul className="space-y-1">
                                {explanation.bestPractices.map((practice, index) => (
                                  <li
                                    key={index}
                                    className="text-sm text-muted-foreground flex items-start gap-2"
                                  >
                                    <span className="text-green-500 mt-1">✓</span>
                                    {practice}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Learning Suggestions */}
                          {explanation.learningSuggestions && (
                            <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                              <h5 className="text-sm font-semibold flex items-center gap-2 mb-2">
                                <ArrowRight className="w-4 h-4 text-primary" />
                                What's Next?
                              </h5>
                              <p className="text-sm text-muted-foreground">
                                {explanation.learningSuggestions}
                              </p>
                            </div>
                          )}

                          {/* Resources */}
                          {explanation.resources && explanation.resources.length > 0 && (
                            <div>
                              <h5 className="text-sm font-semibold flex items-center gap-2 mb-2">
                                <Link2 className="w-4 h-4 text-accent" />
                                Related Resources
                              </h5>
                              <div className="space-y-2">
                                {explanation.resources.map((resource, index) => (
                                  <a
                                    key={index}
                                    href={resource.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="flex items-center gap-3 p-2 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors group"
                                  >
                                    <div
                                      className={cn(
                                        "p-1.5 rounded-md",
                                        getResourceBadgeColor(resource.type)
                                      )}
                                    >
                                      {getResourceIcon(resource.type)}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                      <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                                        {resource.title}
                                      </p>
                                      <p className="text-xs text-muted-foreground capitalize">
                                        {resource.type}
                                      </p>
                                    </div>
                                    <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                                  </a>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Action Buttons */}
                          <div className="flex gap-2 pt-2">
                            <Button
                              variant="gradient"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/study-timer?topic=${encodeURIComponent(topic)}`);
                              }}
                              className="flex-1"
                            >
                              <Play className="w-4 h-4 mr-2" />
                              Start Study Session
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                generateExplanation();
                              }}
                              disabled={isLoading}
                            >
                              <Sparkles className="w-4 h-4 mr-2" />
                              Regenerate
                            </Button>
                          </div>
                        </>
                      ) : null}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
