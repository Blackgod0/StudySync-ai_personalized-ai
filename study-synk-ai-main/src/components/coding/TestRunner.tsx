import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Play, CheckCircle2, XCircle, Clock, AlertTriangle, Plus, Trash2, Save, Download } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { usePyodide } from "@/hooks/use-pyodide";

interface Example {
  input: string;
  output: string;
  explanation?: string;
}

interface CustomTestCase {
  id: string;
  input: string;
  expected_output: string;
  description?: string;
}

interface TestResult {
  input: string;
  expected: string;
  actual: string;
  passed: boolean;
  error?: string;
  executionTime?: number;
  isCustom?: boolean;
}

interface TestRunnerProps {
  code: string;
  language: string;
  examples: Example[];
  challengeTitle: string;
  onTestComplete?: (results: TestResult[]) => void;
}

export function TestRunner({ code, language, examples, challengeTitle, onTestComplete }: TestRunnerProps) {
  const [results, setResults] = useState<TestResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [customTestCases, setCustomTestCases] = useState<CustomTestCase[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [newInput, setNewInput] = useState("");
  const [newOutput, setNewOutput] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  
  const { user } = useAuth();
  const { toast } = useToast();
  const { isLoading: isPyodideLoading, isReady: isPyodideReady, loadPyodide, runPython } = usePyodide();

  const isPython = language === "python";
  const isJavaScript = language === "javascript" || language === "typescript";
  const isSupported = isPython || isJavaScript;

  // Load Pyodide when Python is selected
  useEffect(() => {
    if (isPython && !isPyodideReady && !isPyodideLoading) {
      loadPyodide();
    }
  }, [isPython, isPyodideReady, isPyodideLoading, loadPyodide]);

  // Fetch custom test cases when challenge changes
  useEffect(() => {
    if (user && challengeTitle) {
      fetchCustomTestCases();
    }
  }, [user, challengeTitle]);

  const fetchCustomTestCases = async () => {
    if (!user || !challengeTitle) return;

    const { data, error } = await supabase
      .from("custom_test_cases")
      .select("*")
      .eq("user_id", user.id)
      .eq("challenge_title", challengeTitle)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Error fetching custom test cases:", error);
      return;
    }

    setCustomTestCases(data || []);
  };

  const saveCustomTestCase = async () => {
    if (!user || !challengeTitle || !newInput.trim() || !newOutput.trim()) {
      toast({
        title: "Error",
        description: "Please provide both input and expected output",
        variant: "destructive",
      });
      return;
    }

    setIsSaving(true);

    const { data, error } = await supabase
      .from("custom_test_cases")
      .insert({
        user_id: user.id,
        challenge_title: challengeTitle,
        input: newInput.trim(),
        expected_output: newOutput.trim(),
        description: newDescription.trim() || null,
      })
      .select()
      .single();

    setIsSaving(false);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to save test case",
        variant: "destructive",
      });
      return;
    }

    setCustomTestCases([...customTestCases, data]);
    setNewInput("");
    setNewOutput("");
    setNewDescription("");
    setIsDialogOpen(false);
    toast({
      title: "Test Case Saved",
      description: "Your custom test case has been added",
    });
  };

  const deleteCustomTestCase = async (id: string) => {
    const { error } = await supabase
      .from("custom_test_cases")
      .delete()
      .eq("id", id);

    if (error) {
      toast({
        title: "Error",
        description: "Failed to delete test case",
        variant: "destructive",
      });
      return;
    }

    setCustomTestCases(customTestCases.filter((tc) => tc.id !== id));
    toast({
      title: "Test Case Deleted",
      description: "Your custom test case has been removed",
    });
  };

  const parseInput = (inputStr: string): any[] => {
    const args: any[] = [];
    const parts = inputStr.split(/,\s*(?=[a-zA-Z_])/);

    for (const part of parts) {
      const match = part.match(/=\s*(.+)/);
      if (match) {
        try {
          let value = match[1].trim();
          if (value.startsWith('[') && value.endsWith(']')) {
            args.push(JSON.parse(value));
          } else if (value === 'true' || value === 'false') {
            args.push(value === 'true');
          } else if (!isNaN(Number(value))) {
            args.push(Number(value));
          } else if (value.startsWith('"') || value.startsWith("'")) {
            args.push(value.slice(1, -1));
          } else {
            args.push(value);
          }
        } catch {
          args.push(match[1].trim());
        }
      } else {
        try {
          const trimmed = part.trim();
          if (trimmed.startsWith('[')) {
            args.push(JSON.parse(trimmed));
          } else if (!isNaN(Number(trimmed))) {
            args.push(Number(trimmed));
          } else {
            args.push(trimmed);
          }
        } catch {
          args.push(part.trim());
        }
      }
    }

    return args;
  };

  const parsePythonInput = (inputStr: string): string => {
    // Convert input format to Python arguments
    const parts = inputStr.split(/,\s*(?=[a-zA-Z_])/);
    const pythonArgs: string[] = [];

    for (const part of parts) {
      const match = part.match(/(\w+)\s*=\s*(.+)/);
      if (match) {
        pythonArgs.push(match[2].trim());
      } else {
        pythonArgs.push(part.trim());
      }
    }

    return pythonArgs.join(", ");
  };

  const normalizeOutput = (output: any): string => {
    if (output === null) return "null";
    if (output === undefined) return "undefined";
    if (typeof output === "object") {
      return JSON.stringify(output);
    }
    return String(output);
  };

  const compareOutputs = (actual: string, expected: string): boolean => {
    const normalizedActual = actual.replace(/\s+/g, "").toLowerCase();
    const normalizedExpected = expected.replace(/\s+/g, "").toLowerCase();
    
    // Handle Python/JS differences (None vs null, True vs true, etc.)
    const pythonToJs = (s: string) => 
      s.replace(/none/g, "null")
       .replace(/true/g, "true")
       .replace(/false/g, "false")
       .replace(/'/g, '"');
    
    return normalizedActual === normalizedExpected || 
           pythonToJs(normalizedActual) === pythonToJs(normalizedExpected);
  };

  const runJavaScriptTest = async (testCode: string, args: any[]): Promise<{ output: any; error?: string }> => {
    try {
      const funcMatch = testCode.match(/function\s+(\w+)\s*\(/);
      const arrowMatch = testCode.match(/(?:const|let|var)\s+(\w+)\s*=\s*(?:\([^)]*\)|[^=])\s*=>/);
      const funcName = funcMatch?.[1] || arrowMatch?.[1] || "solution";

      const wrappedCode = `
        ${testCode}
        return ${funcName}(...arguments);
      `;

      const executor = new Function(wrappedCode);

      const timeoutMs = 5000;
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error("Execution timeout (5s)")), timeoutMs);
      });

      const executionPromise = new Promise((resolve) => {
        resolve(executor(...args));
      });

      const output = await Promise.race([executionPromise, timeoutPromise]);
      return { output };
    } catch (err) {
      return { output: null, error: err instanceof Error ? err.message : "Execution error" };
    }
  };

  const runPythonTest = async (testCode: string, inputStr: string): Promise<{ output: string; error?: string }> => {
    if (!isPyodideReady) {
      return { output: "", error: "Python runtime not loaded" };
    }

    try {
      // Extract function name from Python code
      const funcMatch = testCode.match(/def\s+(\w+)\s*\(/);
      const funcName = funcMatch?.[1] || "solution";

      // Parse input for Python
      const pythonArgs = parsePythonInput(inputStr);

      // Create test code that calls the function and prints result
      const fullCode = `
${testCode}

result = ${funcName}(${pythonArgs})
print(result)
`;

      const { result, error } = await runPython(fullCode);
      
      if (error) {
        return { output: "", error };
      }

      return { output: result || "" };
    } catch (err) {
      return { output: "", error: err instanceof Error ? err.message : "Execution error" };
    }
  };

  const runTests = async () => {
    if (!isSupported) {
      setError(`Browser execution supports JavaScript, TypeScript, and Python. Current: ${language}`);
      return;
    }

    if (isPython && !isPyodideReady) {
      setError("Python runtime is still loading. Please wait...");
      return;
    }

    setIsRunning(true);
    setError(null);
    const testResults: TestResult[] = [];

    const allTests = [
      ...examples.map((e) => ({ input: e.input, output: e.output, isCustom: false })),
      ...customTestCases.map((c) => ({ input: c.input, output: c.expected_output, isCustom: true })),
    ];

    for (const testCase of allTests) {
      const startTime = performance.now();
      let result: TestResult = {
        input: testCase.input,
        expected: testCase.output,
        actual: "",
        passed: false,
        isCustom: testCase.isCustom,
      };

      try {
        let output: any;
        let testError: string | undefined;

        if (isJavaScript) {
          const args = parseInput(testCase.input);
          const jsResult = await runJavaScriptTest(code, args);
          output = jsResult.output;
          testError = jsResult.error;
        } else if (isPython) {
          const pyResult = await runPythonTest(code, testCase.input);
          output = pyResult.output;
          testError = pyResult.error;
        }

        const executionTime = performance.now() - startTime;

        if (testError) {
          result = {
            ...result,
            error: testError,
            executionTime,
          };
        } else {
          const actualOutput = normalizeOutput(output);
          const passed = compareOutputs(actualOutput, testCase.output);

          result = {
            ...result,
            actual: actualOutput,
            passed,
            executionTime,
          };
        }
      } catch (err) {
        result = {
          ...result,
          error: err instanceof Error ? err.message : "Execution error",
        };
      }

      testResults.push(result);
    }

    setResults(testResults);
    setIsRunning(false);
    onTestComplete?.(testResults);
  };

  const passedCount = results.filter((r) => r.passed).length;
  const totalCount = results.length;
  const totalTests = examples.length + customTestCases.length;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between p-3 border-b border-border bg-secondary/30">
        <div className="flex items-center gap-3">
          <h3 className="font-semibold text-sm">Test Runner</h3>
          {results.length > 0 && (
            <Badge
              variant={passedCount === totalCount ? "default" : "destructive"}
              className="text-xs"
            >
              {passedCount}/{totalCount} Passed
            </Badge>
          )}
          {isPython && isPyodideLoading && (
            <Badge variant="outline" className="text-xs">
              <Download className="h-3 w-3 mr-1 animate-pulse" />
              Loading Python...
            </Badge>
          )}
          {isPython && isPyodideReady && (
            <Badge variant="outline" className="text-xs text-green-400 border-green-400/50">
              Python Ready
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" disabled={!challengeTitle || !user}>
                <Plus className="h-4 w-4 mr-1" />
                Add Test
              </Button>
            </DialogTrigger>
            <DialogContent className="bg-card border-border">
              <DialogHeader>
                <DialogTitle>Add Custom Test Case</DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="test-input">Input</Label>
                  <Textarea
                    id="test-input"
                    placeholder="e.g., nums = [1, 2, 3], target = 4"
                    value={newInput}
                    onChange={(e) => setNewInput(e.target.value)}
                    className="font-mono text-sm"
                    rows={3}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="test-output">Expected Output</Label>
                  <Input
                    id="test-output"
                    placeholder="e.g., [0, 2]"
                    value={newOutput}
                    onChange={(e) => setNewOutput(e.target.value)}
                    className="font-mono text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="test-description">Description (optional)</Label>
                  <Input
                    id="test-description"
                    placeholder="e.g., Edge case with negative numbers"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                  />
                </div>
                <Button onClick={saveCustomTestCase} className="w-full" disabled={isSaving}>
                  {isSaving ? (
                    <>
                      <Clock className="h-4 w-4 mr-1 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4 mr-1" />
                      Save Test Case
                    </>
                  )}
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          <Button
            size="sm"
            onClick={runTests}
            disabled={isRunning || !code.trim() || totalTests === 0 || (isPython && !isPyodideReady)}
          >
            {isRunning ? (
              <>
                <Clock className="h-4 w-4 mr-1 animate-spin" />
                Running...
              </>
            ) : (
              <>
                <Play className="h-4 w-4 mr-1" />
                Run Tests ({totalTests})
              </>
            )}
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-3 space-y-3">
          {error && (
            <Card className="border-yellow-500/50 bg-yellow-500/10">
              <CardContent className="p-3 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 text-yellow-500 mt-0.5 shrink-0" />
                <p className="text-sm text-yellow-200">{error}</p>
              </CardContent>
            </Card>
          )}

          {/* Custom Test Cases Section */}
          {customTestCases.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Custom Test Cases ({customTestCases.length})
              </h4>
              {customTestCases.map((tc) => (
                <Card key={tc.id} className="border-primary/30 bg-primary/5">
                  <CardContent className="p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 space-y-1 text-sm">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">Custom</Badge>
                          {tc.description && (
                            <span className="text-xs text-muted-foreground">{tc.description}</span>
                          )}
                        </div>
                        <pre className="bg-background/50 p-2 rounded text-xs font-mono overflow-x-auto">
                          Input: {tc.input}
                        </pre>
                        <pre className="bg-background/50 p-2 rounded text-xs font-mono overflow-x-auto">
                          Expected: {tc.expected_output}
                        </pre>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => deleteCustomTestCase(tc.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {results.length === 0 && !error && (
            <div className="text-center py-8 text-muted-foreground">
              <Play className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">Click "Run Tests" to test your code</p>
              <p className="text-xs mt-1">
                {examples.length} example{examples.length !== 1 ? "s" : ""} + {customTestCases.length} custom test{customTestCases.length !== 1 ? "s" : ""}
              </p>
              {!isSupported && (
                <p className="text-xs mt-2 text-yellow-400">
                  Browser execution supports JavaScript, TypeScript, and Python
                </p>
              )}
              {isPython && !isPyodideReady && !isPyodideLoading && (
                <Button variant="outline" size="sm" className="mt-3" onClick={loadPyodide}>
                  <Download className="h-4 w-4 mr-1" />
                  Load Python Runtime
                </Button>
              )}
            </div>
          )}

          {results.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                Results
              </h4>
              {results.map((result, idx) => (
                <Card
                  key={idx}
                  className={
                    result.passed
                      ? "border-green-500/50 bg-green-500/10"
                      : "border-red-500/50 bg-red-500/10"
                  }
                >
                  <CardContent className="p-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {result.passed ? (
                          <CheckCircle2 className="h-4 w-4 text-green-500" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-500" />
                        )}
                        <span className="font-medium text-sm">Test Case {idx + 1}</span>
                        {result.isCustom && (
                          <Badge variant="outline" className="text-xs">Custom</Badge>
                        )}
                      </div>
                      {result.executionTime && (
                        <span className="text-xs text-muted-foreground">
                          {result.executionTime.toFixed(2)}ms
                        </span>
                      )}
                    </div>

                    <div className="grid gap-2 text-sm">
                      <div className="space-y-1">
                        <span className="text-xs text-muted-foreground uppercase tracking-wide">Input:</span>
                        <pre className="bg-background/50 p-2 rounded text-xs font-mono overflow-x-auto">
                          {result.input}
                        </pre>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs text-muted-foreground uppercase tracking-wide">Expected:</span>
                        <pre className="bg-background/50 p-2 rounded text-xs font-mono overflow-x-auto">
                          {result.expected}
                        </pre>
                      </div>
                      <div className="space-y-1">
                        <span className="text-xs text-muted-foreground uppercase tracking-wide">
                          {result.error ? "Error:" : "Actual:"}
                        </span>
                        <pre
                          className={`p-2 rounded text-xs font-mono overflow-x-auto ${
                            result.error
                              ? "bg-red-500/20 text-red-300"
                              : result.passed
                              ? "bg-green-500/20 text-green-300"
                              : "bg-red-500/20 text-red-300"
                          }`}
                        >
                          {result.error || result.actual}
                        </pre>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
