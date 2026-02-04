import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Eye,
  FileText,
  Blend,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Brain,
  Zap,
  GraduationCap,
  Code2,
  Lightbulb,
  BarChart3,
} from "lucide-react";
import { LearningStyle, SkillLevel } from "@/hooks/use-learning-preferences";

interface LearningStyleQuizProps {
  open: boolean;
  onComplete: (style: LearningStyle, level: SkillLevel) => void;
  onSkip: () => void;
}

interface Question {
  id: string;
  question: string;
  options: {
    id: string;
    label: string;
    description: string;
    icon: typeof Eye;
    value: LearningStyle | SkillLevel;
  }[];
}

const QUESTIONS: Question[] = [
  {
    id: "learning-style",
    question: "How do you prefer to learn new coding concepts?",
    options: [
      {
        id: "visual",
        label: "Visual Learner",
        description: "I learn best with diagrams, flowcharts, and step-by-step visual breakdowns",
        icon: Eye,
        value: "visual" as LearningStyle,
      },
      {
        id: "textual",
        label: "Textual Learner",
        description: "I prefer reading detailed explanations with structured text and bullet points",
        icon: FileText,
        value: "textual" as LearningStyle,
      },
      {
        id: "mixed",
        label: "Mixed Learner",
        description: "I like a combination of visual aids and detailed written explanations",
        icon: Blend,
        value: "mixed" as LearningStyle,
      },
    ],
  },
  {
    id: "skill-level",
    question: "What's your current coding experience level?",
    options: [
      {
        id: "beginner",
        label: "Beginner",
        description: "I'm new to programming or learning the basics of data structures",
        icon: Lightbulb,
        value: "beginner" as SkillLevel,
      },
      {
        id: "intermediate",
        label: "Intermediate",
        description: "I understand core concepts and can solve standard coding problems",
        icon: Code2,
        value: "intermediate" as SkillLevel,
      },
      {
        id: "advanced",
        label: "Advanced",
        description: "I'm comfortable with complex algorithms and optimization techniques",
        icon: Zap,
        value: "advanced" as SkillLevel,
      },
    ],
  },
];

export function LearningStyleQuiz({ open, onComplete, onSkip }: LearningStyleQuizProps) {
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [selectedOption, setSelectedOption] = useState<string | null>(null);

  const question = QUESTIONS[currentQuestion];
  const progress = ((currentQuestion + 1) / QUESTIONS.length) * 100;

  const handleSelect = (optionId: string) => {
    setSelectedOption(optionId);
  };

  const handleNext = () => {
    if (!selectedOption) return;

    const newAnswers = { ...answers, [question.id]: selectedOption };
    setAnswers(newAnswers);
    setSelectedOption(null);

    if (currentQuestion < QUESTIONS.length - 1) {
      setCurrentQuestion((prev) => prev + 1);
    } else {
      // Quiz complete - extract answers
      const learningStyle = newAnswers["learning-style"] as LearningStyle;
      const skillLevel = newAnswers["skill-level"] as SkillLevel;
      onComplete(learningStyle, skillLevel);
    }
  };

  const handlePrev = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion((prev) => prev - 1);
      setSelectedOption(answers[QUESTIONS[currentQuestion - 1].id] || null);
    }
  };

  const handleReset = () => {
    setCurrentQuestion(0);
    setAnswers({});
    setSelectedOption(null);
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onSkip()}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden border-border/50 bg-card">
        {/* Header */}
        <div className="gradient-primary p-6 pb-8 relative">
          <motion.div
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="flex items-center justify-center mb-3"
          >
            <div className="w-14 h-14 rounded-2xl bg-background/20 backdrop-blur-sm flex items-center justify-center">
              <Brain className="w-7 h-7 text-white" />
            </div>
          </motion.div>
          <DialogHeader className="text-center">
            <DialogTitle className="text-xl font-heading text-white">
              Personalize Your Experience
            </DialogTitle>
            <DialogDescription className="text-white/80 text-sm mt-1">
              Help us tailor hints and recommendations to your learning style
            </DialogDescription>
          </DialogHeader>
        </div>

        {/* Progress */}
        <div className="px-6 pt-4 -mt-4">
          <div className="bg-background rounded-xl p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
              <span>Question {currentQuestion + 1} of {QUESTIONS.length}</span>
              <span>{Math.round(progress)}% complete</span>
            </div>
            <Progress value={progress} className="h-2" />
          </div>
        </div>

        {/* Question */}
        <div className="p-6 pt-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={question.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ duration: 0.2 }}
            >
              <h3 className="text-lg font-medium mb-4 text-foreground">
                {question.question}
              </h3>

              <div className="space-y-3">
                {question.options.map((option, index) => {
                  const Icon = option.icon;
                  const isSelected = selectedOption === option.id;

                  return (
                    <motion.button
                      key={option.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.1 }}
                      onClick={() => handleSelect(option.id)}
                      className={`w-full p-4 rounded-xl border-2 text-left transition-all ${
                        isSelected
                          ? "border-primary bg-primary/10"
                          : "border-border hover:border-primary/50 hover:bg-secondary/50"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? "gradient-primary"
                              : "bg-secondary"
                          }`}
                        >
                          <Icon
                            className={`w-5 h-5 ${
                              isSelected ? "text-white" : "text-muted-foreground"
                            }`}
                          />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-foreground">
                              {option.label}
                            </span>
                            {isSelected && (
                              <CheckCircle2 className="w-4 h-4 text-primary" />
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-0.5">
                            {option.description}
                          </p>
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Actions */}
        <div className="p-6 pt-0 flex justify-between">
          <div>
            {currentQuestion > 0 && (
              <Button variant="ghost" onClick={handlePrev}>
                <ArrowLeft className="w-4 h-4 mr-1" />
                Back
              </Button>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={onSkip}>
              Skip
            </Button>
            <Button
              variant="gradient"
              onClick={handleNext}
              disabled={!selectedOption}
              className="gap-1"
            >
              {currentQuestion === QUESTIONS.length - 1 ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Complete
                </>
              ) : (
                <>
                  Next
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
