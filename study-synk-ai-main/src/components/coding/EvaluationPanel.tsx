import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { CheckCircle2, XCircle, Clock, HardDrive, Lightbulb } from "lucide-react";

interface TestResult {
  input: string;
  expectedOutput: string;
  actualOutput: string;
  passed: boolean;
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
  testResults: TestResult[];
  suggestions: string[];
  overallFeedback: string;
}

interface EvaluationPanelProps {
  evaluation: Evaluation | null;
  isLoading: boolean;
}

export function EvaluationPanel({ evaluation, isLoading }: EvaluationPanelProps) {
  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center space-y-4">
          <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full mx-auto" />
          <p className="text-muted-foreground">Evaluating your code...</p>
        </div>
      </div>
    );
  }

  if (!evaluation) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center space-y-2 text-muted-foreground">
          <p>Submit your code to see the evaluation</p>
        </div>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-4 space-y-4">
        {/* Overall Result */}
        <Card className={evaluation.passed ? "border-green-500/50 bg-green-500/10" : "border-red-500/50 bg-red-500/10"}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {evaluation.passed ? (
                  <CheckCircle2 className="h-8 w-8 text-green-500" />
                ) : (
                  <XCircle className="h-8 w-8 text-red-500" />
                )}
                <div>
                  <h3 className="font-bold text-lg">
                    {evaluation.passed ? "All Tests Passed!" : "Some Tests Failed"}
                  </h3>
                  <p className="text-sm text-muted-foreground">{evaluation.overallFeedback}</p>
                </div>
              </div>
              <div className="text-right">
                <div className="text-3xl font-bold">{evaluation.score}</div>
                <div className="text-sm text-muted-foreground">Score</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Test Results */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Test Results</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {evaluation.testResults.map((test, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg border ${
                  test.passed
                    ? "border-green-500/30 bg-green-500/10"
                    : "border-red-500/30 bg-red-500/10"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="font-medium text-sm">Test Case {idx + 1}</span>
                  {test.passed ? (
                    <Badge className="bg-green-500/20 text-green-400">Passed</Badge>
                  ) : (
                    <Badge className="bg-red-500/20 text-red-400">Failed</Badge>
                  )}
                </div>
                <div className="grid gap-2 text-xs">
                  <div>
                    <span className="text-muted-foreground">Input: </span>
                    <code className="bg-background/50 px-1 rounded">{test.input}</code>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Expected: </span>
                    <code className="bg-background/50 px-1 rounded">{test.expectedOutput}</code>
                  </div>
                  {!test.passed && (
                    <div>
                      <span className="text-muted-foreground">Got: </span>
                      <code className="bg-background/50 px-1 rounded">{test.actualOutput}</code>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Correctness */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Correctness</CardTitle>
              {evaluation.correctness.passed ? (
                <CheckCircle2 className="h-5 w-5 text-green-500" />
              ) : (
                <XCircle className="h-5 w-5 text-red-500" />
              )}
            </div>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{evaluation.correctness.feedback}</p>
          </CardContent>
        </Card>

        {/* Efficiency */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Efficiency</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex gap-4">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Time: {evaluation.efficiency.timeComplexity}</span>
              </div>
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm">Space: {evaluation.efficiency.spaceComplexity}</span>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">{evaluation.efficiency.feedback}</p>
          </CardContent>
        </Card>

        {/* Code Quality */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Code Quality</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <div className="flex justify-between text-sm">
                <span>Quality Score</span>
                <span>{evaluation.codeQuality.score}/100</span>
              </div>
              <Progress value={evaluation.codeQuality.score} className="h-2" />
            </div>
            <p className="text-sm text-muted-foreground">{evaluation.codeQuality.feedback}</p>
          </CardContent>
        </Card>

        {/* Suggestions */}
        {evaluation.suggestions.length > 0 && (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Lightbulb className="h-4 w-4" />
                Suggestions for Improvement
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {evaluation.suggestions.map((suggestion, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-sm">
                    <span className="text-primary mt-0.5">•</span>
                    <span className="text-muted-foreground">{suggestion}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </ScrollArea>
  );
}
