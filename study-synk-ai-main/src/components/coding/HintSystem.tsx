import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { SessionSignals } from "@/hooks/use-coding-session";
import {
  Lightbulb,
  ChevronRight,
  ChevronDown,
  AlertCircle,
  BookOpen,
  Sparkles,
  Lock,
  Unlock,
  RefreshCw,
  Brain,
  Target,
  Zap,
} from "lucide-react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

interface Question {
  title: string;
  description: string;
  examples: Array<{ input: string; output: string; explanation?: string }>;
  constraints: string[];
  topics?: string[];
  hints?: string[];
}

interface HintResponse {
  hint: string;
  concept: string;
  encouragement: string;
  nextSteps: string[];
  prerequisiteCheck: string | null;
  codeIssueSpotted: string | null;
}

interface HintSystemProps {
  question: Question | null;
  currentCode: string;
  language: string;
  sessionSignals: SessionSignals;
  skillLevel?: "beginner" | "intermediate" | "advanced";
  learningStyle?: "visual" | "textual" | "mixed";
  autoSuggest?: boolean;
}

const HINT_LEVELS = [
  { level: 1, name: "Conceptual", icon: Lightbulb, color: "text-green-400", description: "Gentle guidance" },
  { level: 2, name: "Directional", icon: Target, color: "text-yellow-400", description: "Approach hints" },
  { level: 3, name: "Technical", icon: Brain, color: "text-orange-400", description: "Algorithm details" },
  { level: 4, name: "Complete Guide", icon: Zap, color: "text-red-400", description: "Full walkthrough" },
];

export function HintSystem({
  question,
  currentCode,
  language,
  sessionSignals,
  skillLevel = "intermediate",
  learningStyle = "mixed",
  autoSuggest = true,
}: HintSystemProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [currentHintLevel, setCurrentHintLevel] = useState(0);
  const [hints, setHints] = useState<Record<number, HintResponse>>({});
  const [isOpen, setIsOpen] = useState(true);
  const [showAutoSuggestion, setShowAutoSuggestion] = useState(false);

  // Check if auto-suggestion should trigger
  const shouldAutoSuggest = autoSuggest && (
    sessionSignals.progressStalled ||
    sessionSignals.failedTestCases >= 3 ||
    (sessionSignals.timeSpentMinutes >= 5 && sessionSignals.totalAttempts === 0) ||
    sessionSignals.hasCompilationError
  );

  const hintMutation = useMutation({
    mutationFn: async (level: number) => {
      const { data, error } = await supabase.functions.invoke("generate-hint", {
        body: {
          question,
          currentCode,
          language,
          hintLevel: level,
          studentContext: {
            skillLevel,
            learningStyle,
            totalAttempts: sessionSignals.totalAttempts,
            failedTestCases: sessionSignals.failedTestCases,
            hasCompilationError: sessionSignals.hasCompilationError,
            hasRuntimeError: sessionSignals.hasRuntimeError,
            timeSpentMinutes: sessionSignals.timeSpentMinutes,
            recentErrors: sessionSignals.recentErrors,
          },
        },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      return { level, hint: data.hint as HintResponse };
    },
    onSuccess: ({ level, hint }) => {
      setHints((prev) => ({ ...prev, [level]: hint }));
      setCurrentHintLevel(level);
      toast({
        title: `Level ${level} Hint Unlocked`,
        description: HINT_LEVELS[level - 1].description,
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to get hint",
        variant: "destructive",
      });
    },
  });

  const requestHint = (level: number) => {
    if (!question) {
      toast({
        title: "No Question",
        description: "Generate a coding challenge first",
        variant: "destructive",
      });
      return;
    }

    // Must unlock levels in order
    if (level > 1 && !hints[level - 1]) {
      toast({
        title: "Locked",
        description: "Unlock previous hint levels first",
        variant: "destructive",
      });
      return;
    }

    hintMutation.mutate(level);
  };

  const dismissAutoSuggestion = () => {
    setShowAutoSuggestion(false);
  };

  // Show helpful content even without a question
  if (!question) {
    return (
      <Card className="border-primary/30">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-primary" />
            AI Hint System
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-center py-6">
            <div className="p-3 rounded-full bg-primary/10 w-fit mx-auto mb-3">
              <Lightbulb className="h-8 w-8 text-primary" />
            </div>
            <h3 className="font-medium mb-2">Progressive AI Hints</h3>
            <p className="text-sm text-muted-foreground mb-4">
              Generate a coding challenge to unlock personalized hints tailored to your skill level.
            </p>
            <div className="grid grid-cols-2 gap-2 text-left">
              {HINT_LEVELS.map(({ level, name, icon: Icon, color, description }) => (
                <div
                  key={level}
                  className="p-2 rounded-lg bg-secondary/30 border border-border"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Icon className={`h-3 w-3 ${color}`} />
                    <span className="text-xs font-medium">Level {level}: {name}</span>
                  </div>
                  <p className="text-[10px] text-muted-foreground">{description}</p>
                </div>
              ))}
            </div>
          </div>
          
          <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/30">
            <div className="flex items-start gap-2 text-xs">
              <Brain className="h-4 w-4 text-blue-400 mt-0.5" />
              <div>
                <p className="font-medium text-blue-200 mb-1">Adaptive Learning</p>
                <p className="text-muted-foreground">
                  Hints are personalized based on your skill level ({skillLevel}) and learning style ({learningStyle}).
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-primary/30">
      <Collapsible open={isOpen} onOpenChange={setIsOpen}>
        <CardHeader className="pb-2">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="w-full justify-between p-0 h-auto hover:bg-transparent">
              <CardTitle className="text-sm flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-primary" />
                AI Hint System
                {currentHintLevel > 0 && (
                  <Badge variant="secondary" className="ml-2">
                    Level {currentHintLevel}/4
                  </Badge>
                )}
              </CardTitle>
              {isOpen ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </Button>
          </CollapsibleTrigger>
        </CardHeader>

        <CollapsibleContent>
          <CardContent className="space-y-4">
            {/* Auto-Suggestion Banner */}
            {shouldAutoSuggest && !showAutoSuggestion && currentHintLevel === 0 && (
              <div className="p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/30">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-4 w-4 text-yellow-400 mt-0.5 flex-shrink-0" />
                  <div className="flex-1">
                    <p className="text-sm text-yellow-200">
                      {sessionSignals.progressStalled
                        ? "It looks like you've been stuck for a while."
                        : sessionSignals.failedTestCases >= 3
                        ? "Multiple test cases are failing."
                        : sessionSignals.hasCompilationError
                        ? "There's a compilation error in your code."
                        : "Would you like some guidance?"}
                    </p>
                    <div className="flex gap-2 mt-2">
                      <Button size="sm" variant="secondary" onClick={() => requestHint(1)}>
                        <Lightbulb className="h-3 w-3 mr-1" />
                        Get a Hint
                      </Button>
                      <Button size="sm" variant="ghost" onClick={dismissAutoSuggestion}>
                        Dismiss
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Hint Level Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Hint Progress</span>
                <span>{currentHintLevel}/4 levels unlocked</span>
              </div>
              <Progress value={(currentHintLevel / 4) * 100} className="h-2" />
            </div>

            {/* Hint Level Buttons */}
            <div className="grid grid-cols-2 gap-2">
              {HINT_LEVELS.map(({ level, name, icon: Icon, color, description }) => {
                const isUnlocked = hints[level];
                const isNext = level === currentHintLevel + 1 || (currentHintLevel === 0 && level === 1);
                const isLocked = level > currentHintLevel + 1;

                return (
                  <Button
                    key={level}
                    variant={isUnlocked ? "secondary" : "outline"}
                    size="sm"
                    className={`justify-start ${isLocked ? "opacity-50" : ""}`}
                    onClick={() => isUnlocked ? setCurrentHintLevel(level) : requestHint(level)}
                    disabled={isLocked || hintMutation.isPending}
                  >
                    {isLocked ? (
                      <Lock className="h-3 w-3 mr-2" />
                    ) : isUnlocked ? (
                      <Unlock className={`h-3 w-3 mr-2 ${color}`} />
                    ) : isNext && hintMutation.isPending ? (
                      <RefreshCw className="h-3 w-3 mr-2 animate-spin" />
                    ) : (
                      <Icon className={`h-3 w-3 mr-2 ${color}`} />
                    )}
                    <span className="flex-1 text-left">{name}</span>
                  </Button>
                );
              })}
            </div>

            {/* Current Hint Display */}
            {currentHintLevel > 0 && hints[currentHintLevel] && (
              <div className="space-y-3 p-3 rounded-lg bg-secondary/30 border border-border">
                <div className="flex items-center gap-2">
                  <Badge className={HINT_LEVELS[currentHintLevel - 1].color}>
                    Level {currentHintLevel}: {HINT_LEVELS[currentHintLevel - 1].name}
                  </Badge>
                </div>

                {/* Main Hint */}
                <div className="text-sm whitespace-pre-wrap">{hints[currentHintLevel].hint}</div>

                {/* Concept */}
                {hints[currentHintLevel].concept && (
                  <div className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Brain className="h-3 w-3 mt-0.5" />
                    <span><strong>Concept:</strong> {hints[currentHintLevel].concept}</span>
                  </div>
                )}

                {/* Code Issue Spotted */}
                {hints[currentHintLevel].codeIssueSpotted && (
                  <div className="p-2 rounded bg-orange-500/10 border border-orange-500/30">
                    <div className="flex items-start gap-2 text-xs">
                      <AlertCircle className="h-3 w-3 mt-0.5 text-orange-400" />
                      <span>{hints[currentHintLevel].codeIssueSpotted}</span>
                    </div>
                  </div>
                )}

                {/* Next Steps */}
                {hints[currentHintLevel].nextSteps?.length > 0 && (
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">Next Steps:</p>
                    <ul className="text-xs space-y-1">
                      {hints[currentHintLevel].nextSteps.map((step, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <ChevronRight className="h-3 w-3 mt-0.5 text-primary" />
                          {step}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Prerequisite Check */}
                {hints[currentHintLevel].prerequisiteCheck && (
                  <div className="flex items-start gap-2 p-2 rounded bg-blue-500/10 border border-blue-500/30 text-xs">
                    <BookOpen className="h-3 w-3 mt-0.5 text-blue-400" />
                    <span><strong>Consider reviewing:</strong> {hints[currentHintLevel].prerequisiteCheck}</span>
                  </div>
                )}

                {/* Encouragement */}
                {hints[currentHintLevel].encouragement && (
                  <div className="flex items-start gap-2 text-xs text-green-400">
                    <Sparkles className="h-3 w-3 mt-0.5" />
                    <span>{hints[currentHintLevel].encouragement}</span>
                  </div>
                )}
              </div>
            )}

            {/* No hints yet */}
            {currentHintLevel === 0 && (
              <div className="text-center py-4">
                <Lightbulb className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground mb-2">
                  Need help? Start with a Level 1 hint
                </p>
                <Button
                  size="sm"
                  onClick={() => requestHint(1)}
                  disabled={hintMutation.isPending}
                >
                  {hintMutation.isPending ? (
                    <>
                      <RefreshCw className="h-3 w-3 mr-2 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Lightbulb className="h-3 w-3 mr-2" />
                      Get First Hint
                    </>
                  )}
                </Button>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
