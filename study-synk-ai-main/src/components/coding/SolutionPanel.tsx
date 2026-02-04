import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { Clock, HardDrive, Eye, EyeOff, Code, BookOpen, Zap } from "lucide-react";
import { useState } from "react";
import { CodeEditor } from "./CodeEditor";

interface OptimalSolution {
  code: string;
  explanation: string;
  approach: string;
  timeComplexity: string;
  spaceComplexity: string;
}

interface SolutionPanelProps {
  solution: OptimalSolution | null;
  language: string;
  hasSubmitted: boolean;
}

export function SolutionPanel({ solution, language, hasSubmitted }: SolutionPanelProps) {
  const [revealed, setRevealed] = useState(false);

  if (!hasSubmitted) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center space-y-4 p-6">
          <div className="w-16 h-16 rounded-full bg-secondary/50 flex items-center justify-center mx-auto">
            <Eye className="h-8 w-8 text-muted-foreground" />
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold text-lg">Solution Hidden</h3>
            <p className="text-muted-foreground text-sm max-w-xs mx-auto">
              Submit your code first to unlock the optimal solution and learn from the best approach.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (!solution) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center space-y-2 text-muted-foreground">
          <p>No solution available for this challenge</p>
        </div>
      </div>
    );
  }

  if (!revealed) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center space-y-4 p-6">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
            <Code className="h-8 w-8 text-primary" />
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold text-lg">Ready to View Solution?</h3>
            <p className="text-muted-foreground text-sm max-w-xs mx-auto">
              Click below to reveal the optimal solution with detailed explanation.
            </p>
          </div>
          <Button onClick={() => setRevealed(true)} className="mt-4">
            <Eye className="h-4 w-4 mr-2" />
            Reveal Solution
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-4 space-y-4">
        {/* Header with hide button */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Code className="h-5 w-5 text-primary" />
            <h2 className="text-lg font-bold">Optimal Solution</h2>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setRevealed(false)}>
            <EyeOff className="h-4 w-4 mr-1" />
            Hide
          </Button>
        </div>

        {/* Approach Badge */}
        <Card className="bg-primary/10 border-primary/20">
          <CardContent className="p-4">
            <div className="flex items-center gap-2 mb-2">
              <Zap className="h-4 w-4 text-primary" />
              <span className="font-semibold">Approach</span>
            </div>
            <Badge className="bg-primary/20 text-primary border-primary/30 text-sm">
              {solution.approach}
            </Badge>
          </CardContent>
        </Card>

        {/* Complexity */}
        <div className="flex gap-4">
          <Card className="flex-1 bg-secondary/50">
            <CardContent className="p-3 flex items-center gap-2">
              <Clock className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Time</p>
                <p className="font-mono font-medium">{solution.timeComplexity}</p>
              </div>
            </CardContent>
          </Card>
          <Card className="flex-1 bg-secondary/50">
            <CardContent className="p-3 flex items-center gap-2">
              <HardDrive className="h-4 w-4 text-muted-foreground" />
              <div>
                <p className="text-xs text-muted-foreground">Space</p>
                <p className="font-mono font-medium">{solution.spaceComplexity}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <Separator />

        {/* Explanation */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <BookOpen className="h-4 w-4" />
              Explanation
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
              {solution.explanation}
            </p>
          </CardContent>
        </Card>

        <Separator />

        {/* Code */}
        <div className="space-y-2">
          <h3 className="font-semibold flex items-center gap-2">
            <Code className="h-4 w-4" />
            Solution Code
          </h3>
          <div className="h-[300px] rounded-lg overflow-hidden border border-border">
            <CodeEditor
              language={language}
              value={solution.code}
              onChange={() => {}}
              readOnly
            />
          </div>
        </div>
      </div>
    </ScrollArea>
  );
}
