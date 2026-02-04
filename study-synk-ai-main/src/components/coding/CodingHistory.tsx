import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { format } from "date-fns";
import { CheckCircle2, XCircle, Clock, Code, Trash2, Filter } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

interface CodingSubmission {
  id: string;
  title: string;
  language: string;
  difficulty: string;
  code: string;
  score: number;
  passed: boolean;
  time_complexity: string | null;
  space_complexity: string | null;
  topics: string[] | null;
  created_at: string;
}

interface CodingHistoryProps {
  onViewCode: (code: string, language: string) => void;
}

const difficultyColors: Record<string, string> = {
  easy: "bg-green-500/20 text-green-400 border-green-500/30",
  medium: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
  hard: "bg-red-500/20 text-red-400 border-red-500/30",
};

export function CodingHistory({ onViewCode }: CodingHistoryProps) {
  const [submissions, setSubmissions] = useState<CodingSubmission[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterDifficulty, setFilterDifficulty] = useState<string>("all");
  const [filterLanguage, setFilterLanguage] = useState<string>("all");
  const [filterPassed, setFilterPassed] = useState<string>("all");
  const { user } = useAuth();
  const { toast } = useToast();

  const fetchSubmissions = async () => {
    if (!user) return;

    setIsLoading(true);
    try {
      let query = supabase
        .from("coding_submissions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (filterDifficulty !== "all") {
        query = query.eq("difficulty", filterDifficulty);
      }
      if (filterLanguage !== "all") {
        query = query.eq("language", filterLanguage);
      }
      if (filterPassed !== "all") {
        query = query.eq("passed", filterPassed === "passed");
      }

      const { data, error } = await query;

      if (error) throw error;
      setSubmissions(data || []);
    } catch (error) {
      console.error("Error fetching submissions:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSubmissions();
  }, [user, filterDifficulty, filterLanguage, filterPassed]);

  const handleDelete = async (id: string) => {
    try {
      const { error } = await supabase
        .from("coding_submissions")
        .delete()
        .eq("id", id);

      if (error) throw error;

      setSubmissions((prev) => prev.filter((s) => s.id !== id));
      toast({
        title: "Deleted",
        description: "Submission removed from history",
      });
    } catch (error) {
      console.error("Error deleting submission:", error);
      toast({
        title: "Error",
        description: "Failed to delete submission",
        variant: "destructive",
      });
    }
  };

  const uniqueLanguages = [...new Set(submissions.map((s) => s.language))];

  const stats = {
    total: submissions.length,
    passed: submissions.filter((s) => s.passed).length,
    avgScore: submissions.length
      ? Math.round(submissions.reduce((acc, s) => acc + s.score, 0) / submissions.length)
      : 0,
  };

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Stats */}
      <div className="p-4 border-b border-border">
        <div className="grid grid-cols-3 gap-3">
          <Card className="bg-secondary/50">
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold">{stats.total}</p>
              <p className="text-xs text-muted-foreground">Total</p>
            </CardContent>
          </Card>
          <Card className="bg-green-500/10 border-green-500/20">
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold text-green-400">{stats.passed}</p>
              <p className="text-xs text-muted-foreground">Passed</p>
            </CardContent>
          </Card>
          <Card className="bg-primary/10 border-primary/20">
            <CardContent className="p-3 text-center">
              <p className="text-2xl font-bold text-primary">{stats.avgScore}%</p>
              <p className="text-xs text-muted-foreground">Avg Score</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 border-b border-border space-y-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Filter className="h-4 w-4" />
          <span>Filters</span>
        </div>
        <div className="flex gap-2">
          <Select value={filterDifficulty} onValueChange={setFilterDifficulty}>
            <SelectTrigger className="w-[100px] h-8 text-xs">
              <SelectValue placeholder="Difficulty" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="easy">Easy</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="hard">Hard</SelectItem>
            </SelectContent>
          </Select>

          <Select value={filterLanguage} onValueChange={setFilterLanguage}>
            <SelectTrigger className="w-[100px] h-8 text-xs">
              <SelectValue placeholder="Language" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              {uniqueLanguages.map((lang) => (
                <SelectItem key={lang} value={lang}>
                  {lang}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={filterPassed} onValueChange={setFilterPassed}>
            <SelectTrigger className="w-[100px] h-8 text-xs">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All</SelectItem>
              <SelectItem value="passed">Passed</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Submissions List */}
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-3">
          {submissions.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Code className="h-12 w-12 mx-auto mb-3 opacity-50" />
              <p>No submissions yet</p>
              <p className="text-sm">Complete coding challenges to build your history</p>
            </div>
          ) : (
            submissions.map((submission) => (
              <Card
                key={submission.id}
                className={`transition-colors hover:bg-secondary/30 ${
                  submission.passed ? "border-green-500/20" : "border-red-500/20"
                }`}
              >
                <CardContent className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        {submission.passed ? (
                          <CheckCircle2 className="h-4 w-4 text-green-500 shrink-0" />
                        ) : (
                          <XCircle className="h-4 w-4 text-red-500 shrink-0" />
                        )}
                        <h4 className="font-medium text-sm truncate">{submission.title}</h4>
                      </div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge className={difficultyColors[submission.difficulty]} variant="outline">
                          {submission.difficulty}
                        </Badge>
                        <Badge variant="outline" className="text-xs">
                          {submission.language}
                        </Badge>
                        <span className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {format(new Date(submission.created_at), "MMM d, yyyy")}
                        </span>
                      </div>
                      {submission.topics && submission.topics.length > 0 && (
                        <div className="flex gap-1 mt-2 flex-wrap">
                          {submission.topics.slice(0, 3).map((topic, idx) => (
                            <Badge key={idx} variant="secondary" className="text-xs">
                              {topic}
                            </Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-lg font-bold">{submission.score}</div>
                      <div className="text-xs text-muted-foreground">Score</div>
                    </div>
                  </div>
                  <div className="flex gap-2 mt-3">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1 h-7 text-xs"
                      onClick={() => onViewCode(submission.code, submission.language)}
                    >
                      <Code className="h-3 w-3 mr-1" />
                      View Code
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-destructive hover:text-destructive"
                      onClick={() => handleDelete(submission.id)}
                    >
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
