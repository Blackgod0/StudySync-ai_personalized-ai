import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Lightbulb,
  TrendingDown,
  Clock,
  Target,
  AlertTriangle,
  Check,
  X,
  RefreshCw,
  Sparkles,
  BookOpen,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";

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

interface PlanSuggestionsProps {
  studyPlanId: string;
  suggestions: PlanSuggestion[];
  onRefresh: () => void;
  isLoading?: boolean;
}

const suggestionIcons: Record<string, typeof Lightbulb> = {
  add_practice: Target,
  add_revision: RefreshCw,
  reduce_intensity: Clock,
  split_sessions: Zap,
  intensive_review: AlertTriangle,
};

const suggestionColors: Record<string, string> = {
  add_practice: "text-green-500 bg-green-500/10",
  add_revision: "text-purple-500 bg-purple-500/10",
  reduce_intensity: "text-orange-500 bg-orange-500/10",
  split_sessions: "text-blue-500 bg-blue-500/10",
  intensive_review: "text-red-500 bg-red-500/10",
};

const suggestionLabels: Record<string, string> = {
  add_practice: "Add Practice",
  add_revision: "Add Revision",
  reduce_intensity: "Reduce Intensity",
  split_sessions: "Split Sessions",
  intensive_review: "Intensive Review",
};

export function PlanSuggestions({
  studyPlanId,
  suggestions,
  onRefresh,
  isLoading = false,
}: PlanSuggestionsProps) {
  const { toast } = useToast();
  const [processingIds, setProcessingIds] = useState<Set<string>>(new Set());

  const handleDismiss = async (suggestionId: string) => {
    setProcessingIds((prev) => new Set(prev).add(suggestionId));
    try {
      const { error } = await supabase
        .from("plan_suggestions")
        .update({ is_dismissed: true })
        .eq("id", suggestionId);

      if (error) throw error;

      toast({
        title: "Suggestion dismissed",
        description: "You can analyze again to get new suggestions.",
      });
      onRefresh();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(suggestionId);
        return next;
      });
    }
  };

  const handleApply = async (suggestion: PlanSuggestion) => {
    setProcessingIds((prev) => new Set(prev).add(suggestion.id));
    try {
      // Mark suggestion as applied
      const { error } = await supabase
        .from("plan_suggestions")
        .update({ is_applied: true })
        .eq("id", suggestion.id);

      if (error) throw error;

      // Based on suggestion type, show appropriate feedback
      let message = "Suggestion applied!";
      switch (suggestion.suggestion_type) {
        case "add_practice":
          message = `We'll add ${suggestion.details.recommendedSessions} practice session(s) for ${suggestion.details.topic} in your next schedule regeneration.`;
          break;
        case "add_revision":
          message = `A revision session for ${suggestion.details.topic} will be prioritized in your next schedule.`;
          break;
        case "reduce_intensity":
          message = "Consider reducing your daily study hours when you regenerate your schedule.";
          break;
        case "split_sessions":
          message = `Try breaking your ${suggestion.details.currentDuration}-minute sessions into ${suggestion.details.recommendedDuration}-minute blocks.`;
          break;
        case "intensive_review":
          message = "Focus on weak areas and increase practice frequency before your exam.";
          break;
      }

      toast({
        title: "Suggestion Applied",
        description: message,
      });
      onRefresh();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessingIds((prev) => {
        const next = new Set(prev);
        next.delete(suggestion.id);
        return next;
      });
    }
  };

  if (suggestions.length === 0 && !isLoading) {
    return null;
  }

  return (
    <Card variant="glass" className="mb-6">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Lightbulb className="w-5 h-5 text-yellow-500" />
          AI Suggestions
          {suggestions.length > 0 && (
            <Badge variant="secondary" className="ml-2">
              {suggestions.length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-6 gap-2 text-muted-foreground">
            <Sparkles className="w-4 h-4 animate-spin" />
            <span className="text-sm">Analyzing your performance...</span>
          </div>
        ) : (
          <AnimatePresence mode="popLayout">
            <div className="space-y-3">
              {suggestions.map((suggestion, index) => {
                const Icon = suggestionIcons[suggestion.suggestion_type] || Lightbulb;
                const colorClass = suggestionColors[suggestion.suggestion_type] || "text-primary bg-primary/10";
                const label = suggestionLabels[suggestion.suggestion_type] || "Suggestion";
                const isProcessing = processingIds.has(suggestion.id);

                return (
                  <motion.div
                    key={suggestion.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ delay: index * 0.1 }}
                    className="p-4 rounded-lg border bg-card"
                  >
                        <div className="flex items-start gap-3">
                      <div className={cn("p-2 rounded-lg shrink-0", colorClass)}>
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <Badge variant="outline" className="text-xs">
                            {label}
                          </Badge>
                          {suggestion.details.topic && (
                            <Badge variant="secondary" className="text-xs">
                              {String(suggestion.details.topic)}
                            </Badge>
                          )}
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed">
                          {suggestion.reason}
                        </p>
                        
                        {/* Additional details */}
                        {suggestion.details.avgScore !== undefined && (
                          <div className="mt-2 flex items-center gap-2">
                            <span className="text-xs text-muted-foreground">Score:</span>
                            <span className={cn(
                              "text-xs font-medium",
                              Number(suggestion.details.avgScore) < 50 ? "text-red-500" :
                              Number(suggestion.details.avgScore) < 70 ? "text-orange-500" : "text-green-500"
                            )}>
                              {String(suggestion.details.avgScore)}%
                            </span>
                          </div>
                        )}

                        {/* Action buttons */}
                        <div className="flex items-center gap-2 mt-3">
                          <Button
                            size="sm"
                            variant="default"
                            onClick={() => handleApply(suggestion)}
                            disabled={isProcessing}
                            className="gap-1"
                          >
                            <Check className="w-3 h-3" />
                            Apply
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDismiss(suggestion.id)}
                            disabled={isProcessing}
                            className="gap-1 text-muted-foreground"
                          >
                            <X className="w-3 h-3" />
                            Dismiss
                          </Button>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </AnimatePresence>
        )}
      </CardContent>
    </Card>
  );
}
