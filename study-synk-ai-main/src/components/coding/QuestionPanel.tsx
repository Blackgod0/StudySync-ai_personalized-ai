import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { Lightbulb, Clock, HardDrive, FileText, Code2, ListChecks, HelpCircle } from "lucide-react";
import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";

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
  hints?: string[];
  topics?: string[];
  timeComplexityExpected?: string;
  spaceComplexityExpected?: string;
}

interface QuestionPanelProps {
  question: CodingQuestion | null;
  difficulty: string;
  isLoading: boolean;
}

const difficultyColors: Record<string, string> = {
  easy: "bg-green-500/20 text-green-400 border-green-500/30",
  medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  hard: "bg-red-500/20 text-red-400 border-red-500/30",
};

export function QuestionPanel({ question, difficulty, isLoading }: QuestionPanelProps) {
  const [showHints, setShowHints] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const scrollToSection = (sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element && containerRef.current) {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">Generating challenge...</p>
        </div>
      </div>
    );
  }

  if (!question) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center space-y-2 text-muted-foreground">
          <p>Select a difficulty and language to generate a challenge</p>
        </div>
      </div>
    );
  }

  const navItems = [
    { id: "description", label: "Description", icon: FileText },
    { id: "examples", label: "Examples", icon: Code2 },
    { id: "constraints", label: "Constraints", icon: ListChecks },
    ...(question.hints?.length ? [{ id: "hints", label: "Hints", icon: HelpCircle }] : []),
  ];

  return (
    <div className="h-full overflow-auto" ref={containerRef}>
      {/* Sticky Quick Navigation Bar */}
      <div className="sticky top-0 z-10 flex items-center gap-1 px-4 py-2 border-b border-border bg-card/95 backdrop-blur-sm flex-shrink-0">
        <span className="text-xs text-muted-foreground mr-2">Jump to:</span>
        {navItems.map(({ id, label, icon: Icon }) => (
          <Button
            key={id}
            variant="ghost"
            size="sm"
            className="h-7 text-xs px-2"
            onClick={() => scrollToSection(id)}
          >
            <Icon className="h-3 w-3 mr-1" />
            {label}
          </Button>
        ))}
      </div>

      <div className="p-4 space-y-4 pb-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-xl font-bold">{question.title}</h2>
            <Badge className={difficultyColors[difficulty]}>{difficulty}</Badge>
          </div>
          {question.topics && (
            <div className="flex gap-1 flex-wrap">
              {question.topics.map((topic, idx) => (
                <Badge key={idx} variant="outline" className="text-xs">
                  {topic}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-4 text-sm text-muted-foreground">
          {question.timeComplexityExpected && (
            <div className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              <span>Time: {question.timeComplexityExpected}</span>
            </div>
          )}
          {question.spaceComplexityExpected && (
            <div className="flex items-center gap-1">
              <HardDrive className="h-4 w-4" />
              <span>Space: {question.spaceComplexityExpected}</span>
            </div>
          )}
        </div>

        <Separator />

        <div id="description" className="space-y-2 scroll-mt-4">
          <h3 className="font-semibold">Description</h3>
          <p className="text-sm text-muted-foreground whitespace-pre-wrap">
            {question.description}
          </p>
        </div>

        <div className="space-y-2">
          <h3 className="font-semibold">Input Format</h3>
          <p className="text-sm text-muted-foreground">{question.inputFormat}</p>
        </div>

        <div className="space-y-2">
          <h3 className="font-semibold">Output Format</h3>
          <p className="text-sm text-muted-foreground">{question.outputFormat}</p>
        </div>

        <Separator />

        <div id="examples" className="space-y-3 scroll-mt-4">
          <h3 className="font-semibold">Examples</h3>
          {question.examples.map((example, idx) => (
            <Card key={idx} className="bg-secondary/50 border-border/50">
              <CardContent className="p-4 space-y-3">
                <div className="text-xs font-semibold text-primary mb-2">Example {idx + 1}</div>
                <div className="grid gap-3">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Input:</span>
                    <pre className="text-sm bg-background p-3 rounded-md border border-border/50 overflow-x-auto font-mono whitespace-pre-wrap">
                      {example.input || "N/A"}
                    </pre>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Output:</span>
                    <pre className="text-sm bg-background p-3 rounded-md border border-border/50 overflow-x-auto font-mono whitespace-pre-wrap">
                      {example.output || "N/A"}
                    </pre>
                  </div>
                  {example.explanation && (
                    <div className="space-y-1">
                      <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Explanation:</span>
                      <p className="text-sm text-muted-foreground bg-accent/30 p-3 rounded-md border border-accent/20">
                        {example.explanation}
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Separator />

        <div id="constraints" className="space-y-2 scroll-mt-4">
          <h3 className="font-semibold">Constraints</h3>
          <ul className="text-sm text-muted-foreground space-y-1">
            {question.constraints.map((constraint, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-primary">•</span>
                <span>{constraint}</span>
              </li>
            ))}
          </ul>
        </div>

        {question.hints && question.hints.length > 0 && (
          <Collapsible id="hints" className="scroll-mt-4" open={showHints} onOpenChange={setShowHints}>
            <CollapsibleTrigger asChild>
              <Button variant="outline" size="sm" className="w-full">
                <Lightbulb className="h-4 w-4 mr-2" />
                {showHints ? "Hide Hints" : "Show Hints"}
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 space-y-2">
              {question.hints.map((hint, idx) => (
                <Card key={idx} className="bg-yellow-500/10 border-yellow-500/20">
                  <CardContent className="p-3">
                    <p className="text-sm">
                      <span className="font-medium">Hint {idx + 1}:</span> {hint}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}
      </div>
    </div>
  );
}
