import { useState, useEffect } from "react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { CodeEditor } from "@/components/coding/CodeEditor";
import { QuestionPanel } from "@/components/coding/QuestionPanel";
import { EvaluationPanel } from "@/components/coding/EvaluationPanel";
import { SolutionPanel } from "@/components/coding/SolutionPanel";
import { CodingHistory } from "@/components/coding/CodingHistory";
import { TestRunner } from "@/components/coding/TestRunner";
import { SkillGraph } from "@/components/coding/SkillGraph";
import { AIRecommendations } from "@/components/coding/AIRecommendations";
import { LearningPathPanel } from "@/components/coding/LearningPathPanel";
import { DifficultyAdaptor } from "@/components/coding/DifficultyAdaptor";
import { StudyPlanSync } from "@/components/coding/StudyPlanSync";
import { HintSystem } from "@/components/coding/HintSystem";
import { useSkillTracker } from "@/hooks/use-skill-tracker";
import { useCodingSession } from "@/hooks/use-coding-session";
import { useLearningPreferences } from "@/hooks/use-learning-preferences";
import {
  Play,
  RefreshCw,
  Send,
  Code2,
  History,
  FlaskConical,
  BarChart3,
  Brain,
  Sparkles,
  ChevronDown,
  Lightbulb,
} from "lucide-react";

const LANGUAGES = [
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "python", label: "Python" },
  { value: "java", label: "Java" },
  { value: "cpp", label: "C++" },
  { value: "c", label: "C" },
  { value: "csharp", label: "C#" },
  { value: "go", label: "Go" },
  { value: "rust", label: "Rust" },
  { value: "ruby", label: "Ruby" },
  { value: "php", label: "PHP" },
  { value: "swift", label: "Swift" },
  { value: "kotlin", label: "Kotlin" },
];

const DIFFICULTIES = [
  { value: "easy", label: "Easy", color: "text-green-400" },
  { value: "medium", label: "Medium", color: "text-yellow-400" },
  { value: "hard", label: "Hard", color: "text-red-400" },
];

const TOPICS = [
  "Array",
  "String",
  "Hash Table",
  "Math",
  "Sorting",
  "Recursion",
  "Tree",
  "Graph",
  "Dynamic Programming",
  "Binary Search",
  "Linked List",
  "Stack",
  "Queue",
  "Heap",
  "Greedy",
];

interface OptimalSolution {
  code: string;
  explanation: string;
  approach: string;
  timeComplexity: string;
  spaceComplexity: string;
}

interface CodingQuestion {
  title: string;
  description: string;
  inputFormat: string;
  outputFormat: string;
  examples: Array<{
    input: string;
    output: string;
    explanation?: string;
  }>;
  constraints: string[];
  starterCode: string;
  hints?: string[];
  topics?: string[];
  timeComplexityExpected?: string;
  spaceComplexityExpected?: string;
  optimalSolution?: OptimalSolution;
}

interface Evaluation {
  passed: boolean;
  score: number;
  correctness: {
    passed: boolean;
    feedback: string;
  };
  efficiency: {
    timeComplexity: string;
    spaceComplexity: string;
    meetsExpectations: boolean;
    feedback: string;
  };
  codeQuality: {
    score: number;
    feedback: string;
  };
  testResults: Array<{
    input: string;
    expectedOutput: string;
    actualOutput: string;
    passed: boolean;
  }>;
  suggestions: string[];
  overallFeedback: string;
}

export default function CodingPractice() {
  const [language, setLanguage] = useState("javascript");
  const [difficulty, setDifficulty] = useState("easy");
  const [selectedTopic, setSelectedTopic] = useState<string>("any");
  const [code, setCode] = useState("");
  const [question, setQuestion] = useState<CodingQuestion | null>(null);
  const [evaluation, setEvaluation] = useState<Evaluation | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isEvaluating, setIsEvaluating] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const [activeTab, setActiveTab] = useState("question");
  const [showHistory, setShowHistory] = useState(false);
  const [showSkillGraph, setShowSkillGraph] = useState(false);
  const { toast } = useToast();
  const { user } = useAuth();
  const { trackSubmission } = useSkillTracker();
  const { preferences } = useLearningPreferences();

  // Session tracking for hint system
  const {
    signals: sessionSignals,
    recordCodeChange,
    recordTestAttempt,
    recordCompilationError,
    recordRuntimeError,
    resetSession,
    isStruggling,
    needsHint,
  } = useCodingSession({
    onProgressStalled: () => {
      toast({
        title: "Need Help?",
        description: "Check out the Hints tab for AI-powered guidance!",
      });
    },
  });

  // Track code changes
  useEffect(() => {
    if (code) {
      recordCodeChange(code);
    }
  }, [code, recordCodeChange]);

  const generateQuestion = async (overrideTopic?: string, overrideDifficulty?: string) => {
    setIsGenerating(true);
    setQuestion(null);
    setEvaluation(null);
    setHasSubmitted(false);
    setCode("");
    setShowHistory(false);
    setShowSkillGraph(false);
    resetSession(); // Reset session tracking for new challenge

    const topicToUse = overrideTopic || (selectedTopic === "any" ? undefined : selectedTopic);
    const difficultyToUse = overrideDifficulty || difficulty;

    try {
      const { data, error } = await supabase.functions.invoke("generate-coding-question", {
        body: { 
          difficulty: difficultyToUse, 
          language,
          topic: topicToUse || undefined,
        },
      });

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      setQuestion(data.question);
      setCode(data.question.starterCode || "");
      
      // Update difficulty if override was used
      if (overrideDifficulty) {
        setDifficulty(overrideDifficulty);
      }
      
      toast({
        title: "Challenge Generated!",
        description: `A new ${difficultyToUse} ${language} challenge${topicToUse ? ` on ${topicToUse}` : ""} is ready.`,
      });
    } catch (error) {
      console.error("Error generating question:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to generate question",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const saveSubmission = async (evalResult: Evaluation) => {
    if (!user || !question) return;

    try {
      const { error } = await supabase.from("coding_submissions").insert({
        user_id: user.id,
        title: question.title,
        language,
        difficulty,
        code,
        score: evalResult.score,
        passed: evalResult.passed,
        time_complexity: evalResult.efficiency.timeComplexity,
        space_complexity: evalResult.efficiency.spaceComplexity,
        topics: question.topics || [],
      });

      if (error) throw error;

      // Track skills for each topic
      if (question.topics && question.topics.length > 0) {
        await trackSubmission(
          question.topics,
          language,
          difficulty,
          evalResult.score,
          evalResult.passed
        );
      }
    } catch (error) {
      console.error("Error saving submission:", error);
    }
  };

  const evaluateCode = async () => {
    if (!question || !code.trim()) {
      toast({
        title: "Error",
        description: "Please write some code before submitting",
        variant: "destructive",
      });
      return;
    }

    setIsEvaluating(true);
    setActiveTab("results");

    try {
      const { data, error } = await supabase.functions.invoke("evaluate-code", {
        body: { code, language, question },
      });

      if (error) throw error;

      if (data.error) {
        throw new Error(data.error);
      }

      setEvaluation(data.evaluation);
      setHasSubmitted(true);
      
      // Save to history and track skills
      await saveSubmission(data.evaluation);
      
      toast({
        title: data.evaluation.passed ? "All Tests Passed! 🎉" : "Some Tests Failed",
        description: `Score: ${data.evaluation.score}/100`,
        variant: data.evaluation.passed ? "default" : "destructive",
      });
    } catch (error) {
      console.error("Error evaluating code:", error);
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to evaluate code",
        variant: "destructive",
      });
    } finally {
      setIsEvaluating(false);
    }
  };

  const resetCode = () => {
    if (question?.starterCode) {
      setCode(question.starterCode);
    }
  };

  const handleViewHistoryCode = (historyCode: string, historyLanguage: string) => {
    setCode(historyCode);
    setLanguage(historyLanguage);
    setShowHistory(false);
    toast({
      title: "Code Loaded",
      description: "Your previous submission has been loaded into the editor",
    });
  };

  const handleRecommendationStart = (topic: string, recommendedDifficulty: string) => {
    setSelectedTopic(topic);
    generateQuestion(topic, recommendedDifficulty);
  };

  return (
    <MainLayout>
      <div className="h-[calc(100vh-4rem)] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border bg-card">
          <div className="flex items-center gap-3">
            <Code2 className="h-6 w-6 text-primary" />
            <h1 className="text-xl font-bold">Coding Practice</h1>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <Button
              variant={showSkillGraph ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                setShowSkillGraph(!showSkillGraph);
                setShowHistory(false);
              }}
            >
              <BarChart3 className="h-4 w-4 mr-1" />
              Skills
            </Button>
            <Button
              variant={showHistory ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                setShowHistory(!showHistory);
                setShowSkillGraph(false);
              }}
            >
              <History className="h-4 w-4 mr-1" />
              History
            </Button>
            
            <Select value={language} onValueChange={setLanguage}>
              <SelectTrigger className="w-[130px]">
                <SelectValue placeholder="Language" />
              </SelectTrigger>
              <SelectContent>
                {LANGUAGES.map((lang) => (
                  <SelectItem key={lang.value} value={lang.value}>
                    {lang.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={difficulty} onValueChange={setDifficulty}>
              <SelectTrigger className="w-[110px]">
                <SelectValue placeholder="Difficulty" />
              </SelectTrigger>
              <SelectContent>
                {DIFFICULTIES.map((diff) => (
                  <SelectItem key={diff.value} value={diff.value}>
                    <span className={diff.color}>{diff.label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={selectedTopic} onValueChange={setSelectedTopic}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Any Topic" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any Topic</SelectItem>
                {TOPICS.map((topic) => (
                  <SelectItem key={topic} value={topic}>
                    {topic}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Button onClick={() => generateQuestion()} disabled={isGenerating}>
              {isGenerating ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-2" />
                  New Challenge
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Difficulty Adaptor Bar */}
        <div className="px-4 pt-2">
          <DifficultyAdaptor
            currentDifficulty={difficulty}
            currentTopic={selectedTopic}
            onDifficultyChange={setDifficulty}
          />
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-hidden">
          <ResizablePanelGroup direction="horizontal" className="h-full">
            {/* Left Panel - Question/Results/History/Skills */}
            <ResizablePanel defaultSize={40} minSize={25} maxSize={60}>
              <div className="h-full flex flex-col">
                {showSkillGraph ? (
                  <div className="flex-1 flex flex-col overflow-hidden">
                    <div className="px-4 py-3 border-b border-border bg-secondary/30 flex-shrink-0">
                      <h2 className="font-semibold flex items-center gap-2">
                        <BarChart3 className="h-4 w-4" />
                        Skill Progress
                      </h2>
                    </div>
                    <div className="flex-1 overflow-auto">
                      <SkillGraph />
                    </div>
                  </div>
                ) : showHistory ? (
                  <div className="flex-1 flex flex-col overflow-hidden">
                    <div className="px-4 py-3 border-b border-border bg-secondary/30 flex-shrink-0">
                      <h2 className="font-semibold flex items-center gap-2">
                        <History className="h-4 w-4" />
                        Submission History
                      </h2>
                    </div>
                    <div className="flex-1 overflow-auto">
                      <CodingHistory onViewCode={handleViewHistoryCode} />
                    </div>
                  </div>
                ) : (
                  <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
                    <TabsList className="w-full justify-start rounded-none border-b border-border bg-transparent px-4 flex-shrink-0">
                      <TabsTrigger value="question" className="data-[state=active]:bg-secondary">
                        Question
                      </TabsTrigger>
                      <TabsTrigger value="hints" className="data-[state=active]:bg-secondary relative">
                        <Lightbulb className="h-3 w-3 mr-1" />
                        Hints
                        {needsHint && (
                          <span className="absolute -top-1 -right-1 h-2 w-2 bg-yellow-400 rounded-full animate-pulse" />
                        )}
                      </TabsTrigger>
                      <TabsTrigger value="sandbox" className="data-[state=active]:bg-secondary">
                        <FlaskConical className="h-3 w-3 mr-1" />
                        Sandbox
                      </TabsTrigger>
                      <TabsTrigger value="results" className="data-[state=active]:bg-secondary">
                        Results
                      </TabsTrigger>
                      <TabsTrigger value="solution" className="data-[state=active]:bg-secondary">
                        Solution
                      </TabsTrigger>
                    </TabsList>
                    <TabsContent value="question" className="flex-1 m-0 overflow-hidden">
                      <div className="flex flex-col h-full overflow-hidden">
                        {/* Study Plan Sync */}
                        <div className="px-4 pt-4 flex-shrink-0">
                          <StudyPlanSync />
                        </div>
                        
                        {/* Learning Path Panel - shown when no question */}
                        {!question && !isGenerating && (
                          <div className="px-4 pt-4 flex-shrink-0">
                            <LearningPathPanel 
                              onStartChallenge={handleRecommendationStart}
                              hasActiveQuestion={!!question}
                            />
                          </div>
                        )}
                        
                        <div className="flex-1 overflow-auto">
                          <QuestionPanel
                            question={question}
                            difficulty={difficulty}
                            isLoading={isGenerating}
                          />
                        </div>
                      </div>
                    </TabsContent>
                    <TabsContent value="hints" className="flex-1 m-0 overflow-auto p-4">
                      <HintSystem
                        question={question}
                        currentCode={code}
                        language={language}
                        sessionSignals={sessionSignals}
                        skillLevel={preferences.skillLevel}
                        learningStyle={preferences.learningStyle}
                        autoSuggest={true}
                      />
                    </TabsContent>
                    <TabsContent value="sandbox" className="flex-1 m-0 overflow-auto">
                      <TestRunner
                        code={code}
                        language={language}
                        examples={question?.examples || []}
                        challengeTitle={question?.title || ""}
                      />
                    </TabsContent>
                    <TabsContent value="results" className="flex-1 m-0 overflow-auto">
                      <EvaluationPanel evaluation={evaluation} isLoading={isEvaluating} />
                    </TabsContent>
                    <TabsContent value="solution" className="flex-1 m-0 overflow-hidden">
                      <div className="flex flex-col h-full overflow-hidden">
                        {/* AI Recommendations - Collapsible */}
                        <Collapsible defaultOpen className="px-4 pt-4 flex-shrink-0">
                          <CollapsibleTrigger asChild>
                            <Button variant="ghost" size="sm" className="w-full justify-between px-3 py-2 h-auto bg-secondary/50 hover:bg-secondary">
                              <span className="flex items-center gap-2 text-sm font-medium">
                                <Brain className="h-4 w-4 text-primary" />
                                AI Recommendations
                              </span>
                              <ChevronDown className="h-4 w-4 transition-transform duration-200 [[data-state=open]>&]:rotate-180" />
                            </Button>
                          </CollapsibleTrigger>
                          <CollapsibleContent className="pt-3">
                            <AIRecommendations onStartChallenge={handleRecommendationStart} />
                          </CollapsibleContent>
                        </Collapsible>
                        <div className="flex-1 overflow-auto">
                          <SolutionPanel
                            solution={question?.optimalSolution || null}
                            language={language}
                            hasSubmitted={hasSubmitted}
                          />
                        </div>
                      </div>
                    </TabsContent>
                  </Tabs>
                )}
              </div>
            </ResizablePanel>

            <ResizableHandle withHandle />

            {/* Right Panel - Code Editor */}
            <ResizablePanel defaultSize={60} minSize={30}>
              <div className="h-full flex flex-col">
                <div className="flex items-center justify-between p-2 border-b border-border bg-card flex-shrink-0">
                  <span className="text-sm font-medium px-2">
                    {LANGUAGES.find((l) => l.value === language)?.label || language}
                  </span>
                </div>
                <div className="flex-1 min-h-0">
                  <CodeEditor
                    language={language}
                    value={code}
                    onChange={(value) => setCode(value || "")}
                  />
                </div>
                <div className="flex items-center justify-end gap-2 p-2 border-t border-border bg-card/95 backdrop-blur-sm flex-shrink-0">
                  <Button variant="outline" size="sm" onClick={resetCode} disabled={!question}>
                    <RefreshCw className="h-4 w-4 mr-1" />
                    Reset
                  </Button>
                  <Button
                    size="sm"
                    onClick={evaluateCode}
                    disabled={!question || isEvaluating || !code.trim()}
                  >
                    {isEvaluating ? (
                      <>
                        <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                        Evaluating...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4 mr-1" />
                        Submit
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </div>
      </div>
    </MainLayout>
  );
}
