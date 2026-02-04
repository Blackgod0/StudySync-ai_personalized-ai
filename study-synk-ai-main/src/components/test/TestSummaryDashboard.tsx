import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Trophy,
  Target,
  Clock,
  TrendingUp,
  TrendingDown,
  Brain,
  Zap,
  BarChart3,
  CheckCircle2,
  XCircle,
  Sparkles,
  ChevronDown,
  ChevronUp,
  ArrowRight,
  BookOpen,
  RotateCcw,
  SkipForward,
  Lightbulb,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

interface Question {
  id: number;
  question: string;
  options: string[];
  correctAnswer: number;
  explanation: string;
  cognitiveLevel?: "recall" | "understanding" | "application";
  difficulty?: string;
  topic?: string;
  whyWrongExplanations?: string[];
}

interface TestSummaryDashboardProps {
  questions: Question[];
  selectedAnswers: (number | null)[];
  timeTaken: number;
  topic: string;
  difficulty: string;
  adaptiveDifficulty: boolean;
  onRestart: () => void;
  onViewStudyPlan: () => void;
}

export function TestSummaryDashboard({
  questions,
  selectedAnswers,
  timeTaken,
  topic,
  difficulty,
  adaptiveDifficulty,
  onRestart,
  onViewStudyPlan,
}: TestSummaryDashboardProps) {
  const navigate = useNavigate();
  const [expandedQuestion, setExpandedQuestion] = useState<number | null>(null);

  // Calculate statistics
  const correctCount = questions.reduce(
    (acc, q, i) => acc + (selectedAnswers[i] === q.correctAnswer ? 1 : 0),
    0
  );
  const skippedCount = selectedAnswers.filter((a) => a === null).length;
  const incorrectCount = questions.length - correctCount - skippedCount;
  const scorePercent = Math.round((correctCount / questions.length) * 100);
  const avgTimePerQuestion = Math.round(timeTaken / questions.length);

  // Difficulty distribution
  const difficultyBreakdown = questions.reduce(
    (acc, q, i) => {
      const diff = q.difficulty || difficulty;
      if (!acc[diff]) acc[diff] = { total: 0, correct: 0 };
      acc[diff].total++;
      if (selectedAnswers[i] === q.correctAnswer) acc[diff].correct++;
      return acc;
    },
    {} as Record<string, { total: number; correct: number }>
  );

  // Topic breakdown
  const topicBreakdown = questions.reduce(
    (acc, q, i) => {
      const t = q.topic || topic;
      if (!acc[t]) acc[t] = { total: 0, correct: 0 };
      acc[t].total++;
      if (selectedAnswers[i] === q.correctAnswer) acc[t].correct++;
      return acc;
    },
    {} as Record<string, { total: number; correct: number }>
  );

  // Cognitive level breakdown
  const cognitiveBreakdown = questions.reduce(
    (acc, q, i) => {
      const level = q.cognitiveLevel || "understanding";
      if (!acc[level]) acc[level] = { total: 0, correct: 0 };
      acc[level].total++;
      if (selectedAnswers[i] === q.correctAnswer) acc[level].correct++;
      return acc;
    },
    {} as Record<string, { total: number; correct: number }>
  );

  // AI Recommendations based on performance
  const getRecommendations = () => {
    const recs: { icon: any; title: string; description: string; action?: () => void }[] = [];

    // Check weak topics
    Object.entries(topicBreakdown).forEach(([t, data]) => {
      const percent = (data.correct / data.total) * 100;
      if (percent < 60) {
        recs.push({
          icon: Target,
          title: `Strengthen ${t}`,
          description: `You scored ${Math.round(percent)}% on ${t}. Consider revisiting fundamentals.`,
          action: () => navigate("/study-plan"),
        });
      }
    });

    // Check difficulty performance
    if (difficultyBreakdown.hard && difficultyBreakdown.hard.correct / difficultyBreakdown.hard.total < 0.5) {
      recs.push({
        icon: TrendingDown,
        title: "Master Medium First",
        description: "Focus on medium difficulty before attempting harder problems.",
      });
    }

    // Check cognitive levels
    if (cognitiveBreakdown.application && cognitiveBreakdown.application.correct / cognitiveBreakdown.application.total < 0.5) {
      recs.push({
        icon: Brain,
        title: "Practice Application Skills",
        description: "Work on applying concepts to real-world scenarios.",
      });
    }

    // Time-based recommendations
    if (avgTimePerQuestion > 120) {
      recs.push({
        icon: Clock,
        title: "Improve Speed",
        description: "Practice timed tests to improve response time.",
      });
    }

    // Positive reinforcement
    if (scorePercent >= 80) {
      recs.push({
        icon: TrendingUp,
        title: "Ready for Next Level",
        description: "Great performance! Try harder difficulty or advanced topics.",
      });
    }

    return recs.slice(0, 4);
  };

  const recommendations = getRecommendations();

  const getPerformanceGrade = () => {
    if (scorePercent >= 90) return { grade: "A+", color: "text-accent", message: "Excellent!" };
    if (scorePercent >= 80) return { grade: "A", color: "text-accent", message: "Great job!" };
    if (scorePercent >= 70) return { grade: "B", color: "text-primary", message: "Good work!" };
    if (scorePercent >= 60) return { grade: "C", color: "text-warning", message: "Keep practicing!" };
    return { grade: "D", color: "text-destructive", message: "Needs improvement" };
  };

  const performance = getPerformanceGrade();

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="space-y-6"
    >
      {/* Hero Score Card */}
      <Card variant="glow">
        <CardContent className="p-8 text-center">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: "spring", delay: 0.2 }}
            className="w-24 h-24 rounded-full gradient-primary flex items-center justify-center mx-auto mb-6"
          >
            <span className={cn("text-4xl font-bold text-primary-foreground", performance.color)}>
              {performance.grade}
            </span>
          </motion.div>
          <h2 className="font-heading text-3xl font-bold mb-2">Test Complete!</h2>
          <p className="text-muted-foreground mb-6">{performance.message}</p>

          <div className="grid grid-cols-4 gap-4 mb-8">
            <div className="p-4 rounded-lg bg-secondary/50">
              <Target className="w-6 h-6 text-primary mx-auto mb-2" />
              <div className="text-2xl font-bold">
                {correctCount}/{questions.length}
              </div>
              <div className="text-xs text-muted-foreground">Correct</div>
            </div>
            <div className="p-4 rounded-lg bg-secondary/50">
              <Trophy className="w-6 h-6 text-accent mx-auto mb-2" />
              <div className="text-2xl font-bold">{scorePercent}%</div>
              <div className="text-xs text-muted-foreground">Score</div>
            </div>
            <div className="p-4 rounded-lg bg-secondary/50">
              <Clock className="w-6 h-6 text-primary mx-auto mb-2" />
              <div className="text-2xl font-bold">
                {Math.floor(timeTaken / 60)}:{String(timeTaken % 60).padStart(2, "0")}
              </div>
              <div className="text-xs text-muted-foreground">Time</div>
            </div>
            <div className="p-4 rounded-lg bg-secondary/50">
              <Zap className="w-6 h-6 text-primary mx-auto mb-2" />
              <div className="text-2xl font-bold">{avgTimePerQuestion}s</div>
              <div className="text-xs text-muted-foreground">Avg/Question</div>
            </div>
          </div>

          <div className="flex gap-4 justify-center">
            <Button variant="outline" onClick={onRestart}>
              <RotateCcw className="w-4 h-4 mr-2" />
              New Test
            </Button>
            <Button variant="gradient" onClick={onViewStudyPlan}>
              <BookOpen className="w-4 h-4 mr-2" />
              Update Study Plan
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Performance Analytics */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* Difficulty Breakdown */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="w-5 h-5 text-primary" />
              Performance by Difficulty
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {Object.entries(difficultyBreakdown).map(([diff, data]) => {
              const percent = Math.round((data.correct / data.total) * 100);
              return (
                <div key={diff}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="capitalize font-medium">{diff}</span>
                    <span className="text-muted-foreground">
                      {data.correct}/{data.total} ({percent}%)
                    </span>
                  </div>
                  <Progress value={percent} className="h-2" />
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Topic Breakdown */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="w-5 h-5 text-primary" />
              Performance by Topic
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {Object.entries(topicBreakdown).map(([t, data]) => {
              const percent = Math.round((data.correct / data.total) * 100);
              return (
                <div key={t}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium truncate max-w-[60%]">{t}</span>
                    <span className="text-muted-foreground">
                      {data.correct}/{data.total} ({percent}%)
                    </span>
                  </div>
                  <Progress value={percent} className="h-2" />
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Cognitive Level Analysis */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Brain className="w-5 h-5 text-primary" />
              Cognitive Level Analysis
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {Object.entries(cognitiveBreakdown).map(([level, data]) => {
              const percent = Math.round((data.correct / data.total) * 100);
              const levelLabels: Record<string, string> = {
                recall: "Knowledge Recall",
                understanding: "Conceptual Understanding",
                application: "Practical Application",
              };
              return (
                <div key={level}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium">{levelLabels[level] || level}</span>
                    <span className="text-muted-foreground">
                      {data.correct}/{data.total} ({percent}%)
                    </span>
                  </div>
                  <Progress value={percent} className="h-2" />
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* AI Recommendations */}
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Lightbulb className="w-5 h-5 text-primary" />
              AI Recommendations
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recommendations.length > 0 ? (
              recommendations.map((rec, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="flex items-start gap-3 p-3 rounded-lg bg-secondary/50"
                >
                  <rec.icon className="w-5 h-5 text-primary flex-shrink-0 mt-0.5" />
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm">{rec.title}</p>
                    <p className="text-xs text-muted-foreground">{rec.description}</p>
                  </div>
                  {rec.action && (
                    <Button variant="ghost" size="sm" onClick={rec.action}>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  )}
                </motion.div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                Great performance! Keep up the excellent work.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detailed Question Review */}
      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            Detailed Question Review
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {questions.map((q, qIndex) => {
            const userAnswer = selectedAnswers[qIndex];
            const isCorrect = userAnswer === q.correctAnswer;
            const isSkipped = userAnswer === null;
            const isExpanded = expandedQuestion === qIndex;

            return (
              <motion.div
                key={q.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: qIndex * 0.03 }}
                className={cn(
                  "rounded-lg border",
                  isSkipped
                    ? "border-muted bg-muted/5"
                    : isCorrect
                    ? "border-accent/50 bg-accent/5"
                    : "border-destructive/50 bg-destructive/5"
                )}
              >
                <button
                  onClick={() => setExpandedQuestion(isExpanded ? null : qIndex)}
                  className="w-full p-4 text-left"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 flex-1">
                      <div
                        className={cn(
                          "w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0",
                          isSkipped
                            ? "bg-muted text-muted-foreground"
                            : isCorrect
                            ? "bg-accent text-accent-foreground"
                            : "bg-destructive text-destructive-foreground"
                        )}
                      >
                        {isSkipped ? (
                          <SkipForward className="w-4 h-4" />
                        ) : isCorrect ? (
                          <CheckCircle2 className="w-4 h-4" />
                        ) : (
                          <XCircle className="w-4 h-4" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs text-muted-foreground">Q{qIndex + 1}</span>
                          {q.difficulty && (
                            <Badge variant="outline" className="text-xs">
                              {q.difficulty}
                            </Badge>
                          )}
                          {q.cognitiveLevel && (
                            <Badge variant="secondary" className="text-xs capitalize">
                              {q.cognitiveLevel}
                            </Badge>
                          )}
                        </div>
                        <p className="font-medium text-sm line-clamp-2">{q.question}</p>
                      </div>
                    </div>
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                    )}
                  </div>
                </button>

                {isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    className="px-4 pb-4 border-t border-border mt-2 pt-4"
                  >
                    <div className="space-y-2 mb-4">
                      {q.options.map((option, oIndex) => {
                        const isUserChoice = userAnswer === oIndex;
                        const isCorrectOption = q.correctAnswer === oIndex;
                        return (
                          <div
                            key={oIndex}
                            className={cn(
                              "p-3 rounded-lg flex items-start gap-3",
                              isCorrectOption
                                ? "bg-accent/20 border border-accent"
                                : isUserChoice
                                ? "bg-destructive/20 border border-destructive"
                                : "bg-secondary/30 border border-transparent"
                            )}
                          >
                            <div
                              className={cn(
                                "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0",
                                isCorrectOption
                                  ? "bg-accent text-accent-foreground"
                                  : isUserChoice
                                  ? "bg-destructive text-destructive-foreground"
                                  : "bg-muted text-muted-foreground"
                              )}
                            >
                              {String.fromCharCode(65 + oIndex)}
                            </div>
                            <div className="flex-1">
                              <span className={isCorrectOption ? "font-medium" : ""}>{option}</span>
                              {isCorrectOption && (
                                <span className="ml-2 text-xs font-medium text-accent">
                                  ✓ Correct
                                </span>
                              )}
                              {isUserChoice && !isCorrectOption && (
                                <span className="ml-2 text-xs font-medium text-destructive">
                                  ✗ Your answer
                                </span>
                              )}
                              {/* Why wrong explanation */}
                              {q.whyWrongExplanations &&
                                isUserChoice &&
                                !isCorrectOption &&
                                q.whyWrongExplanations[oIndex] && (
                                  <p className="text-xs text-destructive/80 mt-1">
                                    {q.whyWrongExplanations[oIndex]}
                                  </p>
                                )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    <div className="p-3 rounded-lg bg-primary/10 border border-primary/30">
                      <p className="text-sm font-medium flex items-center gap-2 mb-1">
                        <Sparkles className="w-4 h-4 text-primary" />
                        Explanation
                      </p>
                      <p className="text-sm text-muted-foreground">{q.explanation}</p>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            );
          })}
        </CardContent>
      </Card>
    </motion.div>
  );
}
