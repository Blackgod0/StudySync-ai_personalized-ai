import { useState } from "react";
import { motion } from "framer-motion";
import {
  Settings2,
  Play,
  Sparkles,
  Clock,
  BookOpen,
  Brain,
  Target,
  Zap,
  AlertTriangle,
  ListChecks,
  Code,
  MessageSquare,
  Shuffle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface TestConfig {
  topics: string[];
  questionCount: number;
  difficulty: "easy" | "medium" | "hard";
  questionTypes: ("mcq" | "short-answer" | "coding")[];
  testMode: "timed" | "practice";
  timedMinutes: number;
  adaptiveDifficulty: boolean;
  weakAreaFocus: boolean;
  cognitiveBalance: boolean;
}

interface TestConfigFormProps {
  onStartTest: (config: TestConfig) => void;
  isGenerating: boolean;
  weakTopics: string[];
}

const questionTypeOptions = [
  { id: "mcq", label: "Multiple Choice", icon: ListChecks, description: "Standard MCQ questions" },
  { id: "short-answer", label: "Short Answer", icon: MessageSquare, description: "Brief text responses" },
  { id: "coding", label: "Coding", icon: Code, description: "Programming problems" },
];

export function TestConfigForm({ onStartTest, isGenerating, weakTopics }: TestConfigFormProps) {
  const [topicInput, setTopicInput] = useState("");
  const [topics, setTopics] = useState<string[]>([]);
  const [questionCount, setQuestionCount] = useState([10]);
  const [difficulty, setDifficulty] = useState<"easy" | "medium" | "hard">("medium");
  const [questionTypes, setQuestionTypes] = useState<("mcq" | "short-answer" | "coding")[]>(["mcq"]);
  const [testMode, setTestMode] = useState<"timed" | "practice">("practice");
  const [timedMinutes, setTimedMinutes] = useState([30]);
  const [adaptiveDifficulty, setAdaptiveDifficulty] = useState(true);
  const [weakAreaFocus, setWeakAreaFocus] = useState(false);
  const [cognitiveBalance, setCognitiveBalance] = useState(true);

  const handleAddTopic = () => {
    if (topicInput.trim() && !topics.includes(topicInput.trim())) {
      setTopics([...topics, topicInput.trim()]);
      setTopicInput("");
    }
  };

  const handleRemoveTopic = (topic: string) => {
    setTopics(topics.filter((t) => t !== topic));
  };

  const handleAddWeakTopic = (topic: string) => {
    if (!topics.includes(topic)) {
      setTopics([...topics, topic]);
    }
  };

  const toggleQuestionType = (type: "mcq" | "short-answer" | "coding") => {
    if (questionTypes.includes(type)) {
      if (questionTypes.length > 1) {
        setQuestionTypes(questionTypes.filter((t) => t !== type));
      }
    } else {
      setQuestionTypes([...questionTypes, type]);
    }
  };

  const handleStartTest = () => {
    if (topics.length === 0) return;
    onStartTest({
      topics,
      questionCount: questionCount[0],
      difficulty,
      questionTypes,
      testMode,
      timedMinutes: timedMinutes[0],
      adaptiveDifficulty,
      weakAreaFocus,
      cognitiveBalance,
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-3xl mx-auto space-y-6"
    >
      {/* Topics Configuration */}
      <Card variant="glow">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-primary" />
            Configure Your Test
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Topics Input */}
          <div>
            <Label htmlFor="topic">Topics (add multiple for comprehensive tests)</Label>
            <div className="flex gap-2 mt-2">
              <Input
                id="topic"
                placeholder="e.g., Data Structures, Algorithms..."
                value={topicInput}
                onChange={(e) => setTopicInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleAddTopic()}
              />
              <Button variant="outline" onClick={handleAddTopic}>
                Add
              </Button>
            </div>
            {topics.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {topics.map((topic) => (
                  <Badge
                    key={topic}
                    variant="secondary"
                    className="pl-3 pr-1 py-1 flex items-center gap-2"
                  >
                    {topic}
                    <button
                      onClick={() => handleRemoveTopic(topic)}
                      className="w-5 h-5 rounded-full bg-muted hover:bg-destructive hover:text-destructive-foreground flex items-center justify-center text-xs"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Weak Topics Quick Add */}
          {weakTopics.length > 0 && (
            <div className="p-4 rounded-lg bg-destructive/10 border border-destructive/30">
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="w-4 h-4 text-destructive" />
                <span className="font-medium text-sm">Focus on Weak Areas</span>
              </div>
              <p className="text-xs text-muted-foreground mb-3">
                These topics need more practice based on your history:
              </p>
              <div className="flex flex-wrap gap-2">
                {weakTopics.map((topic) => (
                  <Button
                    key={topic}
                    variant="outline"
                    size="sm"
                    onClick={() => handleAddWeakTopic(topic)}
                    disabled={topics.includes(topic)}
                    className="text-xs"
                  >
                    + {topic}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Question Count */}
          <div>
            <Label>Number of Questions: {questionCount[0]}</Label>
            <Slider
              value={questionCount}
              onValueChange={setQuestionCount}
              min={5}
              max={50}
              step={5}
              className="mt-4"
            />
            <div className="flex justify-between text-xs text-muted-foreground mt-1">
              <span>5 (Quick)</span>
              <span>25 (Standard)</span>
              <span>50 (Comprehensive)</span>
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <Label>Base Difficulty Level</Label>
            <RadioGroup
              value={difficulty}
              onValueChange={(v) => setDifficulty(v as "easy" | "medium" | "hard")}
              className="grid grid-cols-3 gap-4 mt-2"
            >
              {["easy", "medium", "hard"].map((level) => (
                <div key={level}>
                  <RadioGroupItem value={level} id={level} className="peer sr-only" />
                  <Label
                    htmlFor={level}
                    className="flex flex-col items-center justify-center rounded-lg border-2 border-border bg-secondary/50 p-4 hover:bg-secondary cursor-pointer peer-data-[state=checked]:border-primary transition-all"
                  >
                    <span className="capitalize font-medium">{level}</span>
                  </Label>
                </div>
              ))}
            </RadioGroup>
          </div>
        </CardContent>
      </Card>

      {/* Question Types */}
      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shuffle className="w-5 h-5 text-primary" />
            Question Types
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-3 gap-4">
            {questionTypeOptions.map((option) => {
              const isSelected = questionTypes.includes(option.id as any);
              return (
                <button
                  key={option.id}
                  onClick={() => toggleQuestionType(option.id as any)}
                  className={cn(
                    "p-4 rounded-lg border-2 transition-all text-left",
                    isSelected
                      ? "border-primary bg-primary/10"
                      : "border-border hover:border-primary/50"
                  )}
                >
                  <option.icon
                    className={cn("w-6 h-6 mb-2", isSelected ? "text-primary" : "text-muted-foreground")}
                  />
                  <p className="font-medium text-sm">{option.label}</p>
                  <p className="text-xs text-muted-foreground">{option.description}</p>
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Test Mode */}
      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            Test Mode
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <RadioGroup
            value={testMode}
            onValueChange={(v) => setTestMode(v as "timed" | "practice")}
            className="grid grid-cols-2 gap-4"
          >
            <div>
              <RadioGroupItem value="practice" id="practice" className="peer sr-only" />
              <Label
                htmlFor="practice"
                className="flex items-center gap-3 rounded-lg border-2 border-border bg-secondary/50 p-4 hover:bg-secondary cursor-pointer peer-data-[state=checked]:border-primary transition-all"
              >
                <BookOpen className="w-5 h-5" />
                <div>
                  <p className="font-medium">Practice Mode</p>
                  <p className="text-xs text-muted-foreground">Learn at your own pace</p>
                </div>
              </Label>
            </div>
            <div>
              <RadioGroupItem value="timed" id="timed" className="peer sr-only" />
              <Label
                htmlFor="timed"
                className="flex items-center gap-3 rounded-lg border-2 border-border bg-secondary/50 p-4 hover:bg-secondary cursor-pointer peer-data-[state=checked]:border-primary transition-all"
              >
                <Clock className="w-5 h-5" />
                <div>
                  <p className="font-medium">Timed Mode</p>
                  <p className="text-xs text-muted-foreground">Simulate exam conditions</p>
                </div>
              </Label>
            </div>
          </RadioGroup>

          {testMode === "timed" && (
            <div className="pl-4 border-l-2 border-primary">
              <Label>Time Limit: {timedMinutes[0]} minutes</Label>
              <Slider
                value={timedMinutes}
                onValueChange={setTimedMinutes}
                min={10}
                max={120}
                step={5}
                className="mt-3"
              />
              <div className="flex justify-between text-xs text-muted-foreground mt-1">
                <span>10 min</span>
                <span>60 min</span>
                <span>120 min</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI Features */}
      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-primary" />
            AI-Powered Features
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
            <div className="flex items-center gap-3">
              <Zap className="w-5 h-5 text-primary" />
              <div>
                <p className="font-medium">Adaptive Difficulty</p>
                <p className="text-xs text-muted-foreground">
                  Adjusts question difficulty based on your performance
                </p>
              </div>
            </div>
            <Switch checked={adaptiveDifficulty} onCheckedChange={setAdaptiveDifficulty} />
          </div>

          <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
            <div className="flex items-center gap-3">
              <Target className="w-5 h-5 text-primary" />
              <div>
                <p className="font-medium">Weak Area Focus</p>
                <p className="text-xs text-muted-foreground">
                  Prioritize questions from topics you've struggled with
                </p>
              </div>
            </div>
            <Switch checked={weakAreaFocus} onCheckedChange={setWeakAreaFocus} />
          </div>

          <div className="flex items-center justify-between p-4 rounded-lg bg-secondary/50">
            <div className="flex items-center gap-3">
              <Brain className="w-5 h-5 text-primary" />
              <div>
                <p className="font-medium">Cognitive Level Balance</p>
                <p className="text-xs text-muted-foreground">
                  Mix recall, understanding, and application questions
                </p>
              </div>
            </div>
            <Switch checked={cognitiveBalance} onCheckedChange={setCognitiveBalance} />
          </div>
        </CardContent>
      </Card>

      {/* Start Button */}
      <Button
        variant="gradient"
        size="lg"
        className="w-full gap-2"
        onClick={handleStartTest}
        disabled={isGenerating || topics.length === 0}
      >
        {isGenerating ? (
          <>
            <Sparkles className="w-5 h-5 animate-spin" />
            Generating AI-Powered Test...
          </>
        ) : (
          <>
            <Play className="w-5 h-5" />
            Start Test
          </>
        )}
      </Button>
    </motion.div>
  );
}
