import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  Brain,
  Target,
  TrendingUp,
  Lightbulb,
  Zap,
  BookOpen,
  Trophy,
  AlertTriangle,
  Flame,
  GraduationCap,
  RefreshCw,
  ArrowRight,
  X,
  Sparkles,
  ChevronRight,
  Code2,
  CheckCircle2,
} from "lucide-react";

interface Recommendation {
  id: string;
  recommendation_type: string;
  topic: string;
  difficulty: string;
  reason: string;
  is_dismissed: boolean;
  is_completed: boolean;
  created_at: string;
}

interface LearningPathPanelProps {
  onStartChallenge: (topic: string, difficulty: string) => void;
  hasActiveQuestion: boolean;
}

const RECOMMENDATION_ICONS: Record<string, typeof Lightbulb> = {
  practice: Target,
  strengthen: TrendingUp,
  explore: Lightbulb,
  challenge: Zap,
  prerequisite: BookOpen,
  weakness: AlertTriangle,
  streak: Flame,
  mastery: Trophy,
};

const RECOMMENDATION_COLORS: Record<string, string> = {
  practice: "border-blue-500/30 bg-blue-500/10",
  strengthen: "border-yellow-500/30 bg-yellow-500/10",
  explore: "border-green-500/30 bg-green-500/10",
  challenge: "border-red-500/30 bg-red-500/10",
  prerequisite: "border-purple-500/30 bg-purple-500/10",
  weakness: "border-orange-500/30 bg-orange-500/10",
  streak: "border-pink-500/30 bg-pink-500/10",
  mastery: "border-emerald-500/30 bg-emerald-500/10",
};

const DIFFICULTY_COLORS: Record<string, string> = {
  easy: "text-green-400 bg-green-400/20",
  medium: "text-yellow-400 bg-yellow-400/20",
  hard: "text-red-400 bg-red-400/20",
};

const SUGGESTED_TOPICS = [
  { topic: "Array", difficulty: "easy", icon: "📊", description: "Master fundamental data manipulation" },
  { topic: "String", difficulty: "easy", icon: "📝", description: "Learn text processing techniques" },
  { topic: "Hash Table", difficulty: "easy", icon: "🔑", description: "Efficient lookup operations" },
  { topic: "Sorting", difficulty: "easy", icon: "📈", description: "Organize data efficiently" },
  { topic: "Binary Search", difficulty: "medium", icon: "🔍", description: "Divide and conquer approach" },
  { topic: "Recursion", difficulty: "medium", icon: "🔄", description: "Solve problems elegantly" },
  { topic: "Dynamic Programming", difficulty: "hard", icon: "🧩", description: "Optimize overlapping subproblems" },
  { topic: "Graph", difficulty: "hard", icon: "🕸️", description: "Navigate complex relationships" },
];

export function LearningPathPanel({ onStartChallenge, hasActiveQuestion }: LearningPathPanelProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isGenerating, setIsGenerating] = useState(false);

  // Fetch recommendations
  const { data: recommendations = [], isLoading: isLoadingRecs } = useQuery({
    queryKey: ["coding-recommendations", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("coding_recommendations")
        .select("*")
        .eq("user_id", user.id)
        .eq("is_dismissed", false)
        .eq("is_completed", false)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return data as Recommendation[];
    },
    enabled: !!user,
  });

  // Fetch user's skill data
  const { data: skills = [] } = useQuery({
    queryKey: ["coding-skills", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("coding_skills")
        .select("*")
        .eq("user_id", user.id);

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  // Calculate overall progress
  const completedTopics = skills.filter(s => Number(s.average_score) >= 70).length;
  const totalTopicsAttempted = skills.length;
  const overallProgress = totalTopicsAttempted > 0 
    ? Math.round((completedTopics / Math.max(totalTopicsAttempted, 12)) * 100) 
    : 0;

  const dismissMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("coding_recommendations")
        .update({ is_dismissed: true })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coding-recommendations"] });
    },
  });

  const completeMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("coding_recommendations")
        .update({ is_completed: true })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coding-recommendations"] });
    },
  });

  const generateRecommendations = async () => {
    if (!user) return;

    setIsGenerating(true);
    try {
      const [skillsRes, submissionsRes] = await Promise.all([
        supabase.from("coding_skills").select("*").eq("user_id", user.id),
        supabase
          .from("coding_submissions")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      const userSkills = skillsRes.data || [];
      const submissions = submissionsRes.data || [];

      const newRecommendations: Omit<Recommendation, "id" | "created_at">[] = [];

      // Weak topics
      const weakTopics = userSkills
        .filter((s) => s.total_attempts >= 2 && Number(s.average_score) < 60)
        .sort((a, b) => Number(a.average_score) - Number(b.average_score));

      if (weakTopics.length > 0) {
        const weakest = weakTopics[0];
        newRecommendations.push({
          recommendation_type: "weakness",
          topic: weakest.topic,
          difficulty: "easy",
          reason: `Your ${weakest.topic} score is ${Math.round(Number(weakest.average_score))}%. Start with easier problems to build a solid foundation.`,
          is_dismissed: false,
          is_completed: false,
        });
      }

      // Strengthen medium topics
      const mediumTopics = userSkills
        .filter((s) => Number(s.average_score) >= 60 && Number(s.average_score) < 80)
        .sort((a, b) => Number(a.average_score) - Number(b.average_score));

      if (mediumTopics.length > 0) {
        newRecommendations.push({
          recommendation_type: "strengthen",
          topic: mediumTopics[0].topic,
          difficulty: "medium",
          reason: `Good progress in ${mediumTopics[0].topic}! Challenge yourself with medium difficulty.`,
          is_dismissed: false,
          is_completed: false,
        });
      }

      // Explore new topics
      const exploredTopics = new Set(userSkills.map((s) => s.topic));
      const allTopics = SUGGESTED_TOPICS.map(t => t.topic);
      const unexploredTopics = allTopics.filter((t) => !exploredTopics.has(t));

      if (unexploredTopics.length > 0) {
        const nextTopic = unexploredTopics[Math.floor(Math.random() * unexploredTopics.length)];
        newRecommendations.push({
          recommendation_type: "explore",
          topic: nextTopic,
          difficulty: "easy",
          reason: `Broaden your skills! ${nextTopic} is essential for coding interviews.`,
          is_dismissed: false,
          is_completed: false,
        });
      }

      // Challenge for strong areas
      const strongTopics = userSkills
        .filter((s) => Number(s.average_score) >= 80 && s.difficulty !== "hard")
        .sort((a, b) => Number(b.average_score) - Number(a.average_score));

      if (strongTopics.length > 0) {
        newRecommendations.push({
          recommendation_type: "challenge",
          topic: strongTopics[0].topic,
          difficulty: "hard",
          reason: `You're excelling at ${strongTopics[0].topic}! Ready for a hard challenge?`,
          is_dismissed: false,
          is_completed: false,
        });
      }

      // Save recommendations
      const toSave = newRecommendations.slice(0, 5);
      if (toSave.length > 0) {
        const { error } = await supabase
          .from("coding_recommendations")
          .insert(toSave.map((r) => ({ ...r, user_id: user.id })));

        if (error) throw error;

        queryClient.invalidateQueries({ queryKey: ["coding-recommendations"] });
        toast({
          title: "Learning Path Updated",
          description: `${toSave.length} personalized recommendations generated.`,
        });
      }
    } catch (error) {
      console.error("Error generating recommendations:", error);
      toast({
        title: "Error",
        description: "Failed to generate recommendations",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStartChallenge = (rec: Recommendation) => {
    completeMutation.mutate(rec.id);
    onStartChallenge(rec.topic, rec.difficulty);
  };

  const handleQuickStart = (topic: string, difficulty: string) => {
    onStartChallenge(topic, difficulty);
  };

  // Auto-generate recommendations on mount if none exist
  useEffect(() => {
    if (user && recommendations.length === 0 && !isLoadingRecs && !isGenerating) {
      generateRecommendations();
    }
  }, [user, recommendations.length, isLoadingRecs]);

  if (hasActiveQuestion) {
    return null;
  }

  return (
    <div className="space-y-4">
      {/* Welcome Card */}
      <Card className="border-primary/30 bg-gradient-to-br from-primary/10 via-background to-background">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/20">
                <Brain className="h-6 w-6 text-primary" />
              </div>
              <div>
                <CardTitle className="text-lg">AI Learning Path</CardTitle>
                <CardDescription>Personalized recommendations based on your performance</CardDescription>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={generateRecommendations}
              disabled={isGenerating}
            >
              {isGenerating ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4" />
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {/* Progress Overview */}
          <div className="mb-4 p-3 rounded-lg bg-secondary/30">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium flex items-center gap-2">
                <GraduationCap className="h-4 w-4 text-primary" />
                Overall Progress
              </span>
              <span className="text-sm text-muted-foreground">
                {completedTopics}/{Math.max(totalTopicsAttempted, 12)} topics mastered
              </span>
            </div>
            <Progress value={overallProgress} className="h-2" />
          </div>

          {/* Recommendations */}
          {recommendations.length > 0 ? (
            <ScrollArea className="h-[200px] pr-2">
              <div className="space-y-2">
                {recommendations.map((rec) => {
                  const Icon = RECOMMENDATION_ICONS[rec.recommendation_type] || Lightbulb;
                  const borderColor = RECOMMENDATION_COLORS[rec.recommendation_type] || "";

                  return (
                    <div
                      key={rec.id}
                      className={`p-3 rounded-lg border ${borderColor} transition-all hover:border-primary/50 hover:shadow-md`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2 flex-1">
                          <Icon className="h-4 w-4 mt-0.5 text-primary shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-medium text-sm">{rec.topic}</span>
                              <Badge className={`text-xs ${DIFFICULTY_COLORS[rec.difficulty]}`}>
                                {rec.difficulty}
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">{rec.reason}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="default"
                            size="sm"
                            className="h-7"
                            onClick={() => handleStartChallenge(rec)}
                          >
                            Start
                            <ArrowRight className="h-3 w-3 ml-1" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => dismissMutation.mutate(rec.id)}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
          ) : isLoadingRecs || isGenerating ? (
            <div className="flex items-center justify-center h-[100px]">
              <RefreshCw className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="text-center py-6">
              <Sparkles className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
              <p className="text-sm text-muted-foreground mb-3">
                Complete challenges to unlock personalized recommendations
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Start Topics */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Code2 className="h-4 w-4 text-primary" />
            Quick Start - Popular Topics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2">
            {SUGGESTED_TOPICS.slice(0, 6).map((item) => {
              const isExplored = skills.some(s => s.topic === item.topic);
              const skillData = skills.find(s => s.topic === item.topic);
              const score = skillData ? Number(skillData.average_score) : 0;

              return (
                <Button
                  key={item.topic}
                  variant="outline"
                  size="sm"
                  className="justify-start h-auto py-2 px-3"
                  onClick={() => handleQuickStart(item.topic, item.difficulty)}
                >
                  <span className="mr-2">{item.icon}</span>
                  <div className="flex-1 text-left">
                    <div className="flex items-center gap-1">
                      <span className="text-xs font-medium">{item.topic}</span>
                      {isExplored && score >= 70 && (
                        <CheckCircle2 className="h-3 w-3 text-green-400" />
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground">
                      {isExplored ? `${Math.round(score)}% mastery` : item.difficulty}
                    </span>
                  </div>
                  <ChevronRight className="h-3 w-3 text-muted-foreground" />
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
