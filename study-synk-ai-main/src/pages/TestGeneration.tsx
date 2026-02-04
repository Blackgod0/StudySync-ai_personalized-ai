import { useState, useRef, useEffect } from "react";
import { motion, Variants } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  FileQuestion,
  Sparkles,
  CheckCircle2,
  XCircle,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  SkipForward,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MainLayout } from "@/components/layout/MainLayout";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { TestConfigForm, TestConfig } from "@/components/test/TestConfigForm";
import { TestTimer } from "@/components/test/TestTimer";
import { TestSummaryDashboard } from "@/components/test/TestSummaryDashboard";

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

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

type TestState = "setup" | "taking" | "review" | "results";

export default function TestGeneration() {
  const { toast } = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [testState, setTestState] = useState<TestState>("setup");
  const [testConfig, setTestConfig] = useState<TestConfig | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const startTimeRef = useRef<number>(0);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<(number | null)[]>([]);
  const [answeredQuestions, setAnsweredQuestions] = useState<Set<number>>(new Set());
  const [showExplanation, setShowExplanation] = useState(false);
  const [timeTaken, setTimeTaken] = useState(0);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [adaptivePerformance, setAdaptivePerformance] = useState({ correct: 0, total: 0 });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const hasSubmittedRef = useRef(false);

  // Fetch weak topics from test results
  const { data: weakTopics = [] } = useQuery({
    queryKey: ["weak-topics", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("test_results")
        .select("topic, correct_answers, total_questions")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20);

      if (!data) return [];

      // Calculate topic performance
      const topicStats: Record<string, { correct: number; total: number }> = {};
      data.forEach((r) => {
        if (!topicStats[r.topic]) topicStats[r.topic] = { correct: 0, total: 0 };
        topicStats[r.topic].correct += r.correct_answers;
        topicStats[r.topic].total += r.total_questions;
      });

      // Filter weak topics (below 60%)
      return Object.entries(topicStats)
        .filter(([_, stats]) => stats.total >= 5 && (stats.correct / stats.total) < 0.6)
        .map(([topic]) => topic);
    },
    enabled: !!user,
  });

  const calculateScore = () => {
    let correct = 0;
    questions.forEach((q, i) => {
      if (selectedAnswers[i] === q.correctAnswer) correct++;
    });
    return correct;
  };

  const saveTestResult = async () => {
    // Prevent duplicate submissions
    if (!user || !testConfig || hasSubmittedRef.current || isSubmitting) return;
    
    hasSubmittedRef.current = true;
    setIsSubmitting(true);
    
    const timeInSeconds = Math.round((Date.now() - startTimeRef.current) / 1000);
    setTimeTaken(timeInSeconds);

    try {
      // Save main test result
      await supabase.from("test_results").insert({
        user_id: user.id,
        topic: testConfig.topics.join(", "),
        difficulty: testConfig.difficulty,
        total_questions: questions.length,
        correct_answers: calculateScore(),
        time_taken_seconds: timeInSeconds,
      });

      // Trigger post-test analysis
      const questionBreakdown = questions.map((q, i) => ({
        topic: q.topic || testConfig.topics[0],
        difficulty: q.difficulty || testConfig.difficulty,
        cognitiveLevel: q.cognitiveLevel || "understanding",
        correct: selectedAnswers[i] === q.correctAnswer,
      }));

      await supabase.functions.invoke("analyze-test-performance", {
        body: {
          testResults: {
            topic: testConfig.topics.join(", "),
            difficulty: testConfig.difficulty,
            totalQuestions: questions.length,
            correctAnswers: calculateScore(),
            timeTaken: timeInSeconds,
            questionBreakdown,
          },
          userId: user.id,
        },
      });
    } catch (error) {
      console.error("Error saving test result:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStartTest = async (config: TestConfig) => {
    setTestConfig(config);
    setIsGenerating(true);

    try {
      const { data, error } = await supabase.functions.invoke("generate-adaptive-test", {
        body: {
          topics: config.topics,
          questionCount: config.questionCount,
          difficulty: config.difficulty,
          questionTypes: config.questionTypes,
          adaptiveDifficulty: config.adaptiveDifficulty,
          weakAreaFocus: config.weakAreaFocus,
          cognitiveBalance: config.cognitiveBalance,
          weakTopics: config.weakAreaFocus ? weakTopics : [],
        },
      });

      if (error) throw new Error(error.message || "Failed to generate questions");
      if (data?.error) throw new Error(data.error);
      if (!data?.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error("No questions generated");
      }

      setQuestions(data.questions);
      setSelectedAnswers(new Array(data.questions.length).fill(null));
      setAnsweredQuestions(new Set());
      setAdaptivePerformance({ correct: 0, total: 0 });
      startTimeRef.current = Date.now();
      setTestState("taking");
      toast({
        title: "Test Generated!",
        description: `${data.questions.length} AI-powered questions ready. ${
          config.testMode === "timed" ? `Time limit: ${config.timedMinutes} minutes.` : "Practice at your own pace."
        }`,
      });
    } catch (error) {
      console.error("Error generating questions:", error);
      toast({
        title: "Generation Failed",
        description: error instanceof Error ? error.message : "Failed to generate questions. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectAnswer = (i: number) => {
    if (showExplanation) return;
    const newAnswers = [...selectedAnswers];
    newAnswers[currentQuestion] = i;
    setSelectedAnswers(newAnswers);
  };

  const handleSubmitAnswer = () => {
    if (selectedAnswers[currentQuestion] !== null) {
      setAnsweredQuestions((prev) => new Set(prev).add(currentQuestion));
      setShowExplanation(true);

      // Update adaptive performance
      const isCorrect = selectedAnswers[currentQuestion] === questions[currentQuestion].correctAnswer;
      setAdaptivePerformance((prev) => ({
        correct: prev.correct + (isCorrect ? 1 : 0),
        total: prev.total + 1,
      }));
    }
  };

  const handleNextQuestion = () => {
    setShowExplanation(false);
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    }
  };

  const handlePrevQuestion = () => {
    setShowExplanation(false);
    if (currentQuestion > 0) {
      setCurrentQuestion(currentQuestion - 1);
    }
  };

  const handleSkipQuestion = () => {
    setShowExplanation(false);
    let nextUnanswered = -1;
    for (let i = currentQuestion + 1; i < questions.length; i++) {
      if (!answeredQuestions.has(i)) {
        nextUnanswered = i;
        break;
      }
    }
    if (nextUnanswered === -1) {
      for (let i = 0; i < currentQuestion; i++) {
        if (!answeredQuestions.has(i)) {
          nextUnanswered = i;
          break;
        }
      }
    }
    if (nextUnanswered !== -1) {
      setCurrentQuestion(nextUnanswered);
    } else if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(currentQuestion + 1);
    }
  };

  const handleGoToQuestion = (index: number) => {
    setShowExplanation(answeredQuestions.has(index));
    setCurrentQuestion(index);
  };

  const handleGoToReview = () => {
    setShowExplanation(false);
    setTestState("review");
  };

  const handleFinishTest = async () => {
    await saveTestResult();
    setTestState("results");
  };

  const handleTimeUp = () => {
    toast({
      title: "Time's Up!",
      description: "Your test has been automatically submitted.",
      variant: "destructive",
    });
    handleFinishTest();
  };

  const handleRestart = () => {
    setTestState("setup");
    setCurrentQuestion(0);
    setSelectedAnswers([]);
    setAnsweredQuestions(new Set());
    setShowExplanation(false);
    setTestConfig(null);
    setQuestions([]);
    setIsSubmitting(false);
    hasSubmittedRef.current = false;
  };

  const unansweredCount = questions.length - answeredQuestions.size;
  const allAnswered = answeredQuestions.size === questions.length;

  return (
    <MainLayout>
      <div className="container mx-auto px-4 py-12">
        {/* Timer for timed mode */}
        {testState === "taking" && testConfig?.testMode === "timed" && (
          <TestTimer
            totalMinutes={testConfig.timedMinutes}
            onTimeUp={handleTimeUp}
            isPaused={testState !== "taking"}
          />
        )}

        <motion.div variants={containerVariants} initial="hidden" animate="visible" className="max-w-4xl mx-auto">
          <motion.div variants={itemVariants} className="text-center mb-12">
            <div className="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center mx-auto mb-6">
              <FileQuestion className="w-8 h-8 text-primary-foreground" />
            </div>
            <h1 className="font-heading text-4xl font-bold mb-4">AI Test Generator</h1>
            <p className="text-muted-foreground text-lg">
              {testState === "setup"
                ? "Create adaptive tests tailored to your learning needs"
                : testState === "results"
                ? "Review your performance and get personalized insights"
                : `Question ${currentQuestion + 1} of ${questions.length}`}
            </p>
          </motion.div>

          {testState === "setup" && (
            <motion.div variants={itemVariants}>
              <TestConfigForm
                onStartTest={handleStartTest}
                isGenerating={isGenerating}
                weakTopics={weakTopics}
              />
            </motion.div>
          )}

          {testState === "taking" && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="grid lg:grid-cols-4 gap-6">
              {/* Question Navigator Sidebar */}
              <div className="lg:col-span-1 order-2 lg:order-1">
                <Card variant="glass" className="sticky top-24">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-sm flex items-center gap-2">
                      <ListChecks className="w-4 h-4" />
                      Questions
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-5 gap-2">
                      {questions.map((q, index) => {
                        const isAnswered = answeredQuestions.has(index);
                        const isCurrent = currentQuestion === index;
                        const hasSelection = selectedAnswers[index] !== null;

                        return (
                          <button
                            key={index}
                            onClick={() => handleGoToQuestion(index)}
                            className={cn(
                              "w-8 h-8 rounded-lg text-xs font-medium transition-all",
                              isCurrent && "ring-2 ring-primary ring-offset-2 ring-offset-background",
                              isAnswered
                                ? "bg-accent text-accent-foreground"
                                : hasSelection
                                ? "bg-primary/20 text-primary border border-primary/50"
                                : "bg-secondary text-muted-foreground hover:bg-secondary/80"
                            )}
                          >
                            {index + 1}
                          </button>
                        );
                      })}
                    </div>
                    <div className="mt-4 pt-4 border-t border-border space-y-2 text-xs">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-accent" />
                        <span className="text-muted-foreground">Answered ({answeredQuestions.size})</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-primary/20 border border-primary/50" />
                        <span className="text-muted-foreground">Selected</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded bg-secondary" />
                        <span className="text-muted-foreground">Unanswered ({unansweredCount})</span>
                      </div>
                    </div>
                    {allAnswered && (
                      <Button variant="gradient" size="sm" className="w-full mt-4 gap-2" onClick={handleGoToReview}>
                        <CheckCircle2 className="w-4 h-4" />
                        Review & Submit
                      </Button>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Question Content */}
              <div className="lg:col-span-3 order-1 lg:order-2">
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-muted-foreground">
                        Question {currentQuestion + 1} of {questions.length}
                      </span>
                      {questions[currentQuestion]?.difficulty && (
                        <Badge variant="outline" className="text-xs capitalize">
                          {questions[currentQuestion].difficulty}
                        </Badge>
                      )}
                      {questions[currentQuestion]?.cognitiveLevel && (
                        <Badge variant="secondary" className="text-xs capitalize">
                          {questions[currentQuestion].cognitiveLevel}
                        </Badge>
                      )}
                    </div>
                    <span className="text-sm text-muted-foreground">{answeredQuestions.size} answered</span>
                  </div>
                  <Progress value={(answeredQuestions.size / questions.length) * 100} className="h-2" />
                </div>

                <Card variant="elevated">
                  <CardContent className="p-8">
                    {questions[currentQuestion]?.topic && (
                      <Badge className="mb-4">{questions[currentQuestion].topic}</Badge>
                    )}
                    <h2 className="font-heading text-xl font-semibold mb-6">{questions[currentQuestion]?.question}</h2>
                    <div className="space-y-3">
                      {questions[currentQuestion]?.options.map((option, i) => {
                        const isSelected = selectedAnswers[currentQuestion] === i;
                        const isCorrect = i === questions[currentQuestion].correctAnswer;
                        const isCurrentAnswered = answeredQuestions.has(currentQuestion);

                        return (
                          <button
                            key={i}
                            onClick={() => handleSelectAnswer(i)}
                            disabled={isCurrentAnswered}
                            className={cn(
                              "w-full p-4 rounded-lg border text-left transition-all",
                              isCurrentAnswered
                                ? isCorrect
                                  ? "border-accent bg-accent/20"
                                  : isSelected
                                  ? "border-destructive bg-destructive/20"
                                  : "border-border"
                                : isSelected
                                ? "border-primary bg-primary/10"
                                : "border-border hover:border-primary/50"
                            )}
                          >
                            <div className="flex items-center gap-3">
                              <div
                                className={cn(
                                  "w-8 h-8 rounded-full flex items-center justify-center font-medium",
                                  isCurrentAnswered && isCorrect
                                    ? "gradient-primary text-primary-foreground"
                                    : isCurrentAnswered && isSelected
                                    ? "bg-destructive text-destructive-foreground"
                                    : isSelected
                                    ? "gradient-primary text-primary-foreground"
                                    : "bg-secondary"
                                )}
                              >
                                {isCurrentAnswered && isCorrect ? (
                                  <CheckCircle2 className="w-5 h-5" />
                                ) : isCurrentAnswered && isSelected ? (
                                  <XCircle className="w-5 h-5" />
                                ) : (
                                  String.fromCharCode(65 + i)
                                )}
                              </div>
                              <span>{option}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {answeredQuestions.has(currentQuestion) && (
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="mt-6 p-4 rounded-lg bg-secondary/50 border border-border"
                      >
                        <h3 className="font-semibold mb-2 flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-primary" />
                          Explanation
                        </h3>
                        <p className="text-muted-foreground">{questions[currentQuestion]?.explanation}</p>
                      </motion.div>
                    )}

                    <div className="flex items-center justify-between mt-8 pt-6 border-t border-border">
                      <div className="flex gap-2">
                        <Button variant="ghost" onClick={handlePrevQuestion} disabled={currentQuestion === 0} size="sm">
                          <ChevronLeft className="w-4 h-4 mr-1" />
                          Previous
                        </Button>
                        <Button variant="ghost" onClick={handleRestart} size="sm">
                          <RotateCcw className="w-4 h-4 mr-1" />
                          Restart
                        </Button>
                      </div>

                      <div className="flex gap-2">
                        {!answeredQuestions.has(currentQuestion) ? (
                          <>
                            <Button variant="outline" onClick={handleSkipQuestion} size="sm" className="gap-1">
                              <SkipForward className="w-4 h-4" />
                              Skip
                            </Button>
                            <Button variant="gradient" onClick={handleSubmitAnswer} disabled={selectedAnswers[currentQuestion] === null}>
                              Submit Answer
                            </Button>
                          </>
                        ) : currentQuestion < questions.length - 1 ? (
                          <Button variant="gradient" onClick={handleNextQuestion} className="gap-1">
                            Next Question
                            <ChevronRight className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button variant="gradient" onClick={handleGoToReview} className="gap-2">
                            <ListChecks className="w-4 h-4" />
                            Review & Submit
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </motion.div>
          )}

          {testState === "review" && (
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
              <Card variant="glow">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ListChecks className="w-5 h-5 text-primary" />
                    Review Your Answers
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="mb-6">
                    <div className="flex items-center justify-between text-sm mb-2">
                      <span className="text-muted-foreground">Questions Answered</span>
                      <span className="font-medium">
                        {answeredQuestions.size} of {questions.length}
                      </span>
                    </div>
                    <Progress value={(answeredQuestions.size / questions.length) * 100} className="h-2" />
                  </div>

                  {unansweredCount > 0 && (
                    <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/50 mb-6">
                      <p className="text-sm text-destructive font-medium">
                        You have {unansweredCount} unanswered question{unansweredCount > 1 ? "s" : ""}. Click on a question below
                        to answer it.
                      </p>
                    </div>
                  )}

                  <div className="grid grid-cols-5 sm:grid-cols-10 gap-2 mb-6">
                    {questions.map((_, index) => {
                      const isAnswered = answeredQuestions.has(index);
                      return (
                        <button
                          key={index}
                          onClick={() => {
                            setCurrentQuestion(index);
                            setTestState("taking");
                          }}
                          className={cn(
                            "w-full aspect-square rounded-lg text-sm font-medium transition-all flex items-center justify-center",
                            isAnswered
                              ? "bg-accent text-accent-foreground"
                              : "bg-destructive/20 text-destructive border border-destructive/50"
                          )}
                        >
                          {index + 1}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex gap-4 justify-center">
                    <Button
                      variant="outline"
                      onClick={() => {
                        setCurrentQuestion(0);
                        setTestState("taking");
                      }}
                    >
                      <ChevronLeft className="w-4 h-4 mr-2" />
                      Back to Test
                    </Button>
                    <Button variant="gradient" onClick={handleFinishTest} className="gap-2">
                      <Sparkles className="w-4 h-4" />
                      Finish Test
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {testState === "results" && testConfig && (
            <motion.div variants={itemVariants}>
              <TestSummaryDashboard
                questions={questions}
                selectedAnswers={selectedAnswers}
                timeTaken={timeTaken}
                topic={testConfig.topics.join(", ")}
                difficulty={testConfig.difficulty}
                adaptiveDifficulty={testConfig.adaptiveDifficulty}
                onRestart={handleRestart}
                onViewStudyPlan={() => navigate("/study-plan")}
              />
            </motion.div>
          )}
        </motion.div>
      </div>
    </MainLayout>
  );
}
