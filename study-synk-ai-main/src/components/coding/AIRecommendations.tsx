import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import {
  Lightbulb,
  TrendingUp,
  Target,
  ArrowRight,
  X,
  RefreshCw,
  Brain,
  Zap,
  BookOpen,
  Trophy,
  AlertTriangle,
  Flame,
  GraduationCap,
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

interface AIRecommendationsProps {
  onStartChallenge: (topic: string, difficulty: string) => void;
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

export function AIRecommendations({ onStartChallenge }: AIRecommendationsProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeTab, setActiveTab] = useState("personalized");

  const { data: recommendations = [], isLoading } = useQuery({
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
      // Fetch user's skill data and recent submissions
      const [skillsRes, submissionsRes] = await Promise.all([
        supabase.from("coding_skills").select("*").eq("user_id", user.id),
        supabase
          .from("coding_submissions")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(20),
      ]);

      const skills = skillsRes.data || [];
      const submissions = submissionsRes.data || [];

      // Generate comprehensive recommendations
      const newRecommendations: Omit<Recommendation, "id" | "created_at">[] = [];

      // 1. Find weak topics (low score, high attempts) - Priority fix
      const weakTopics = skills
        .filter((s) => s.total_attempts >= 2 && Number(s.average_score) < 60)
        .sort((a, b) => Number(a.average_score) - Number(b.average_score));

      if (weakTopics.length > 0) {
        const weakest = weakTopics[0];
        newRecommendations.push({
          recommendation_type: "weakness",
          topic: weakest.topic,
          difficulty: "easy",
          reason: `Your ${weakest.topic} score is ${Math.round(Number(weakest.average_score))}%. Start with easier problems to build a solid foundation before progressing.`,
          is_dismissed: false,
          is_completed: false,
        });
      }

      // 2. Prerequisite suggestions based on struggle patterns
      const recentFailures = submissions.filter((s) => !s.passed).slice(0, 5);
      if (recentFailures.length >= 3) {
        const failedTopics = recentFailures.flatMap((s) => s.topics || []);
        const topicCounts = failedTopics.reduce((acc, t) => {
          acc[t] = (acc[t] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);

        const mostFailedTopic = Object.entries(topicCounts).sort((a, b) => b[1] - a[1])[0];
        if (mostFailedTopic && mostFailedTopic[1] >= 2) {
          newRecommendations.push({
            recommendation_type: "prerequisite",
            topic: mostFailedTopic[0],
            difficulty: "easy",
            reason: `You've struggled with ${mostFailedTopic[0]} recently. Consider reviewing the fundamentals before attempting harder problems.`,
            is_dismissed: false,
            is_completed: false,
          });
        }
      }

      // 3. Topics to strengthen (medium score, needs improvement)
      const mediumTopics = skills
        .filter((s) => Number(s.average_score) >= 60 && Number(s.average_score) < 80)
        .sort((a, b) => Number(a.average_score) - Number(b.average_score));

      if (mediumTopics.length > 0) {
        const toStrengthen = mediumTopics[0];
        newRecommendations.push({
          recommendation_type: "strengthen",
          topic: toStrengthen.topic,
          difficulty: "medium",
          reason: `Good progress in ${toStrengthen.topic} (${Math.round(Number(toStrengthen.average_score))}%)! Challenge yourself with medium difficulty to reach proficiency.`,
          is_dismissed: false,
          is_completed: false,
        });
      }

      // 4. Explore new topics
      const exploredTopics = new Set(skills.map((s) => s.topic));
      const allTopics = [
        "Array",
        "String",
        "Hash Table",
        "Tree",
        "Graph",
        "Dynamic Programming",
        "Recursion",
        "Sorting",
        "Binary Search",
        "Stack",
        "Queue",
        "Linked List",
      ];
      const unexploredTopics = allTopics.filter((t) => !exploredTopics.has(t));

      if (unexploredTopics.length > 0) {
        const nextTopic = unexploredTopics[Math.floor(Math.random() * unexploredTopics.length)];
        newRecommendations.push({
          recommendation_type: "explore",
          topic: nextTopic,
          difficulty: "easy",
          reason: `Broaden your skills! ${nextTopic} is an essential concept in coding interviews and real-world applications.`,
          is_dismissed: false,
          is_completed: false,
        });
      }

      // 5. Challenge recommendations for strong areas
      const strongTopics = skills
        .filter((s) => Number(s.average_score) >= 80 && s.difficulty !== "hard")
        .sort((a, b) => Number(b.average_score) - Number(a.average_score));

      if (strongTopics.length > 0) {
        const strongest = strongTopics[0];
        newRecommendations.push({
          recommendation_type: "challenge",
          topic: strongest.topic,
          difficulty: "hard",
          reason: `You're excelling at ${strongest.topic} (${Math.round(Number(strongest.average_score))}%)! Ready for a hard challenge to master this topic?`,
          is_dismissed: false,
          is_completed: false,
        });
      }

      // 6. Mastery tracking
      const masteredTopics = skills.filter(
        (s) => Number(s.average_score) >= 90 && s.total_attempts >= 5
      );
      if (masteredTopics.length > 0) {
        const mastered = masteredTopics[0];
        newRecommendations.push({
          recommendation_type: "mastery",
          topic: mastered.topic,
          difficulty: "hard",
          reason: `🎉 You've nearly mastered ${mastered.topic}! Complete one more hard challenge to achieve full mastery.`,
          is_dismissed: false,
          is_completed: false,
        });
      }

      // 7. Streak maintenance
      const recentPasses = submissions.filter((s) => s.passed).slice(0, 5);
      if (recentPasses.length >= 3) {
        const streakTopics = recentPasses.flatMap((s) => s.topics || []);
        const mostPracticed = streakTopics[0];
        if (mostPracticed) {
          newRecommendations.push({
            recommendation_type: "streak",
            topic: mostPracticed,
            difficulty: "medium",
            reason: `🔥 You're on a roll! Keep the momentum going with another ${mostPracticed} challenge.`,
            is_dismissed: false,
            is_completed: false,
          });
        }
      }

      // Save recommendations (limit to 5 most relevant)
      const toSave = newRecommendations.slice(0, 5);
      if (toSave.length > 0) {
        const { error } = await supabase
          .from("coding_recommendations")
          .insert(toSave.map((r) => ({ ...r, user_id: user.id })));

        if (error) throw error;

        queryClient.invalidateQueries({ queryKey: ["coding-recommendations"] });
        toast({
          title: "Recommendations Updated",
          description: `${toSave.length} personalized recommendations based on your performance.`,
        });
      } else {
        toast({
          title: "No New Recommendations",
          description: "Complete more challenges to get personalized suggestions.",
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

  // Group recommendations by type
  const groupedRecs = recommendations.reduce((acc, rec) => {
    const type = rec.recommendation_type;
    if (!acc[type]) acc[type] = [];
    acc[type].push(rec);
    return acc;
  }, {} as Record<string, Recommendation[]>);

  const priorityRecs = recommendations.filter((r) =>
    ["weakness", "prerequisite"].includes(r.recommendation_type)
  );
  const growthRecs = recommendations.filter((r) =>
    ["strengthen", "explore", "challenge"].includes(r.recommendation_type)
  );
  const achievementRecs = recommendations.filter((r) =>
    ["mastery", "streak"].includes(r.recommendation_type)
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-32">
        <div className="animate-spin h-6 w-6 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  const renderRecommendation = (rec: Recommendation) => {
    const Icon = RECOMMENDATION_ICONS[rec.recommendation_type] || Lightbulb;
    const borderColor = RECOMMENDATION_COLORS[rec.recommendation_type] || "";

    return (
      <div
        key={rec.id}
        className={`p-3 rounded-lg border ${borderColor} transition-colors hover:border-primary/50`}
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
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={() => handleStartChallenge(rec)}
            >
              <ArrowRight className="h-3 w-3" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6 text-muted-foreground hover:text-destructive"
              onClick={() => dismissMutation.mutate(rec.id)}
            >
              <X className="h-3 w-3" />
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Card className="border-primary/30">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Brain className="h-4 w-4 text-primary" />
            AI Learning Path
          </CardTitle>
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
        {recommendations.length === 0 ? (
          <div className="text-center py-4">
            <GraduationCap className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
            <p className="text-sm text-muted-foreground mb-2">
              No personalized recommendations yet
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={generateRecommendations}
              disabled={isGenerating}
            >
              {isGenerating ? "Analyzing..." : "Generate Learning Path"}
            </Button>
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="w-full grid grid-cols-3 h-8">
              <TabsTrigger value="personalized" className="text-xs">
                All ({recommendations.length})
              </TabsTrigger>
              <TabsTrigger value="priority" className="text-xs">
                Priority ({priorityRecs.length})
              </TabsTrigger>
              <TabsTrigger value="growth" className="text-xs">
                Growth ({growthRecs.length + achievementRecs.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="personalized" className="mt-2">
              <ScrollArea className="h-[180px]">
                <div className="space-y-2 pr-2">
                  {recommendations.map(renderRecommendation)}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="priority" className="mt-2">
              <ScrollArea className="h-[180px]">
                <div className="space-y-2 pr-2">
                  {priorityRecs.length > 0 ? (
                    priorityRecs.map(renderRecommendation)
                  ) : (
                    <p className="text-center text-sm text-muted-foreground py-4">
                      No priority items - you're doing great!
                    </p>
                  )}
                </div>
              </ScrollArea>
            </TabsContent>

            <TabsContent value="growth" className="mt-2">
              <ScrollArea className="h-[180px]">
                <div className="space-y-2 pr-2">
                  {[...achievementRecs, ...growthRecs].length > 0 ? (
                    [...achievementRecs, ...growthRecs].map(renderRecommendation)
                  ) : (
                    <p className="text-center text-sm text-muted-foreground py-4">
                      Complete more challenges to unlock growth recommendations
                    </p>
                  )}
                </div>
              </ScrollArea>
            </TabsContent>
          </Tabs>
        )}
      </CardContent>
    </Card>
  );
}
