import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  ChevronUp,
  ChevronDown,
  Sparkles,
} from "lucide-react";

interface DifficultyAdaptorProps {
  currentDifficulty: string;
  currentTopic?: string;
  onDifficultyChange: (difficulty: string) => void;
  onDifficultySuggestion?: (suggestion: DifficultyAnalysis) => void;
}

interface DifficultyAnalysis {
  suggestedDifficulty: string;
  confidence: number;
  reason: string;
  trend: "improving" | "stable" | "struggling";
  recentPassRate: number;
  averageScore: number;
}

const DIFFICULTIES = ["easy", "medium", "hard"];

export function DifficultyAdaptor({
  currentDifficulty,
  currentTopic,
  onDifficultyChange,
  onDifficultySuggestion,
}: DifficultyAdaptorProps) {
  const { user } = useAuth();
  const [analysis, setAnalysis] = useState<DifficultyAnalysis | null>(null);
  const [showSuggestion, setShowSuggestion] = useState(false);

  const { data: recentSubmissions = [] } = useQuery({
    queryKey: ["recent-submissions-adaptor", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("coding_submissions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10);

      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  useEffect(() => {
    if (recentSubmissions.length < 3) {
      setAnalysis(null);
      return;
    }

    // Analyze recent performance
    const passedCount = recentSubmissions.filter(s => s.passed).length;
    const passRate = passedCount / recentSubmissions.length;
    const avgScore = recentSubmissions.reduce((sum, s) => sum + s.score, 0) / recentSubmissions.length;

    // Calculate trend (compare first half vs second half of recent submissions)
    const midPoint = Math.floor(recentSubmissions.length / 2);
    const recentHalf = recentSubmissions.slice(0, midPoint);
    const olderHalf = recentSubmissions.slice(midPoint);

    const recentAvg = recentHalf.reduce((sum, s) => sum + s.score, 0) / recentHalf.length;
    const olderAvg = olderHalf.reduce((sum, s) => sum + s.score, 0) / olderHalf.length;

    let trend: "improving" | "stable" | "struggling";
    if (recentAvg > olderAvg + 10) {
      trend = "improving";
    } else if (recentAvg < olderAvg - 10) {
      trend = "struggling";
    } else {
      trend = "stable";
    }

    // Determine suggested difficulty
    let suggestedDifficulty = currentDifficulty;
    let reason = "";
    let confidence = 0;

    const currentIndex = DIFFICULTIES.indexOf(currentDifficulty);

    if (passRate >= 0.8 && avgScore >= 80) {
      // User is doing well, suggest harder
      if (currentIndex < DIFFICULTIES.length - 1) {
        suggestedDifficulty = DIFFICULTIES[currentIndex + 1];
        reason = `Excellent performance! ${Math.round(passRate * 100)}% pass rate with ${Math.round(avgScore)}% average score.`;
        confidence = Math.min(passRate * 100, 95);
      } else {
        reason = "You're mastering hard challenges! Keep it up.";
        confidence = 90;
      }
    } else if (passRate < 0.4 || avgScore < 50) {
      // User is struggling, suggest easier
      if (currentIndex > 0) {
        suggestedDifficulty = DIFFICULTIES[currentIndex - 1];
        reason = `Consider stepping back to build confidence. Current pass rate: ${Math.round(passRate * 100)}%.`;
        confidence = Math.min((1 - passRate) * 100, 85);
      } else {
        reason = "Keep practicing easy challenges to build your foundation.";
        confidence = 70;
      }
    } else {
      // Performance is moderate
      reason = `Current level seems appropriate. Pass rate: ${Math.round(passRate * 100)}%, Avg score: ${Math.round(avgScore)}%.`;
      confidence = 60;
    }

    const newAnalysis: DifficultyAnalysis = {
      suggestedDifficulty,
      confidence,
      reason,
      trend,
      recentPassRate: passRate * 100,
      averageScore: avgScore,
    };

    setAnalysis(newAnalysis);
    setShowSuggestion(suggestedDifficulty !== currentDifficulty);
    onDifficultySuggestion?.(newAnalysis);
  }, [recentSubmissions, currentDifficulty, onDifficultySuggestion]);

  const getTrendIcon = () => {
    if (!analysis) return null;
    switch (analysis.trend) {
      case "improving":
        return <TrendingUp className="h-4 w-4 text-green-400" />;
      case "struggling":
        return <TrendingDown className="h-4 w-4 text-red-400" />;
      default:
        return <Minus className="h-4 w-4 text-yellow-400" />;
    }
  };

  const handleAcceptSuggestion = () => {
    if (analysis) {
      onDifficultyChange(analysis.suggestedDifficulty);
      setShowSuggestion(false);
    }
  };

  if (!analysis || recentSubmissions.length < 3) {
    return null;
  }

  return (
    <Card className="border-primary/30 bg-gradient-to-r from-primary/5 to-transparent">
      <CardContent className="p-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1">
              {getTrendIcon()}
              <span className="text-xs text-muted-foreground capitalize">
                {analysis.trend}
              </span>
            </div>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Pass Rate:</span>
              <Progress value={analysis.recentPassRate} className="w-16 h-1.5" />
              <span className="text-xs font-medium">{Math.round(analysis.recentPassRate)}%</span>
            </div>
          </div>

          {showSuggestion && analysis.suggestedDifficulty !== currentDifficulty && (
            <div className="flex items-center gap-2">
              <Sparkles className="h-3 w-3 text-primary animate-pulse" />
              <span className="text-xs">
                Try{" "}
                <Badge variant="outline" className="text-xs py-0 px-1">
                  {analysis.suggestedDifficulty}
                </Badge>
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-5 w-5"
                onClick={handleAcceptSuggestion}
              >
                {DIFFICULTIES.indexOf(analysis.suggestedDifficulty) >
                DIFFICULTIES.indexOf(currentDifficulty) ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </Button>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
