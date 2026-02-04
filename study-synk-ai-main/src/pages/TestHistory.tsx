import { useState, useEffect, useMemo } from "react";
import { motion } from "framer-motion";
import { format, subDays, isAfter, isBefore, startOfDay, endOfDay } from "date-fns";
import {
  History,
  Search,
  Filter,
  Trophy,
  Target,
  Clock,
  Calendar,
  TrendingUp,
  FileQuestion,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MainLayout } from "@/components/layout/MainLayout";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarComponent } from "@/components/ui/calendar";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { EmptyState } from "@/components/ui/EmptyState";
import { cn } from "@/lib/utils";

interface TestResult {
  id: string;
  topic: string;
  difficulty: string;
  total_questions: number;
  correct_answers: number;
  time_taken_seconds: number | null;
  created_at: string;
}

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

export default function TestHistory() {
  const { user } = useAuth();
  const [results, setResults] = useState<TestResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTopic, setSearchTopic] = useState("");
  const [difficultyFilter, setDifficultyFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<string>("all");
  const [startDate, setStartDate] = useState<Date | undefined>();
  const [endDate, setEndDate] = useState<Date | undefined>();

  useEffect(() => {
    if (user) {
      fetchResults();
    }
  }, [user]);

  const fetchResults = async () => {
    if (!user) return;
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from("test_results")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setResults(data || []);
    } catch (error) {
      console.error("Error fetching test results:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const uniqueTopics = useMemo(() => {
    const topics = new Set(results.map((r) => r.topic.toLowerCase()));
    return Array.from(topics);
  }, [results]);

  const filteredResults = useMemo(() => {
    return results.filter((result) => {
      // Topic filter
      if (searchTopic && !result.topic.toLowerCase().includes(searchTopic.toLowerCase())) {
        return false;
      }

      // Difficulty filter
      if (difficultyFilter !== "all" && result.difficulty !== difficultyFilter) {
        return false;
      }

      // Date range filter
      const resultDate = new Date(result.created_at);
      
      if (dateRange === "7days" && isBefore(resultDate, subDays(new Date(), 7))) {
        return false;
      }
      if (dateRange === "30days" && isBefore(resultDate, subDays(new Date(), 30))) {
        return false;
      }
      if (dateRange === "custom") {
        if (startDate && isBefore(resultDate, startOfDay(startDate))) {
          return false;
        }
        if (endDate && isAfter(resultDate, endOfDay(endDate))) {
          return false;
        }
      }

      return true;
    });
  }, [results, searchTopic, difficultyFilter, dateRange, startDate, endDate]);

  const stats = useMemo(() => {
    if (filteredResults.length === 0) {
      return { avgScore: 0, totalTests: 0, avgTime: 0, bestScore: 0 };
    }

    const scores = filteredResults.map((r) => (r.correct_answers / r.total_questions) * 100);
    const times = filteredResults.filter((r) => r.time_taken_seconds).map((r) => r.time_taken_seconds!);

    return {
      totalTests: filteredResults.length,
      avgScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      bestScore: Math.round(Math.max(...scores)),
      avgTime: times.length > 0 ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0,
    };
  }, [filteredResults]);

  const clearFilters = () => {
    setSearchTopic("");
    setDifficultyFilter("all");
    setDateRange("all");
    setStartDate(undefined);
    setEndDate(undefined);
  };

  const hasActiveFilters = searchTopic || difficultyFilter !== "all" || dateRange !== "all";

  const getDifficultyColor = (difficulty: string) => {
    switch (difficulty) {
      case "easy":
        return "bg-accent/20 text-accent border-accent/50";
      case "medium":
        return "bg-primary/20 text-primary border-primary/50";
      case "hard":
        return "bg-destructive/20 text-destructive border-destructive/50";
      default:
        return "bg-secondary text-secondary-foreground";
    }
  };

  const getScoreColor = (percentage: number) => {
    if (percentage >= 80) return "text-accent";
    if (percentage >= 60) return "text-primary";
    if (percentage >= 40) return "text-yellow-500";
    return "text-destructive";
  };

  return (
    <MainLayout>
      <div className="container mx-auto px-4 py-12">
        <motion.div variants={containerVariants} initial="hidden" animate="visible" className="max-w-5xl mx-auto">
          {/* Header */}
          <motion.div variants={itemVariants} className="text-center mb-12">
            <div className="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center mx-auto mb-6">
              <History className="w-8 h-8 text-primary-foreground" />
            </div>
            <h1 className="font-heading text-4xl font-bold mb-4">Test History</h1>
            <p className="text-muted-foreground text-lg">Review your past performance and track your progress</p>
          </motion.div>

          {/* Stats Cards */}
          <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <Card variant="glass">
              <CardContent className="p-4 text-center">
                <FileQuestion className="w-6 h-6 text-primary mx-auto mb-2" />
                <div className="text-2xl font-bold">{stats.totalTests}</div>
                <div className="text-sm text-muted-foreground">Total Tests</div>
              </CardContent>
            </Card>
            <Card variant="glass">
              <CardContent className="p-4 text-center">
                <TrendingUp className="w-6 h-6 text-primary mx-auto mb-2" />
                <div className="text-2xl font-bold">{stats.avgScore}%</div>
                <div className="text-sm text-muted-foreground">Avg Score</div>
              </CardContent>
            </Card>
            <Card variant="glass">
              <CardContent className="p-4 text-center">
                <Trophy className="w-6 h-6 text-accent mx-auto mb-2" />
                <div className="text-2xl font-bold">{stats.bestScore}%</div>
                <div className="text-sm text-muted-foreground">Best Score</div>
              </CardContent>
            </Card>
            <Card variant="glass">
              <CardContent className="p-4 text-center">
                <Clock className="w-6 h-6 text-primary mx-auto mb-2" />
                <div className="text-2xl font-bold">
                  {Math.floor(stats.avgTime / 60)}:{(stats.avgTime % 60).toString().padStart(2, "0")}
                </div>
                <div className="text-sm text-muted-foreground">Avg Time</div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Filters */}
          <motion.div variants={itemVariants}>
            <Card variant="elevated" className="mb-8">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <Filter className="w-5 h-5 text-primary" />
                    Filters
                  </span>
                  {hasActiveFilters && (
                    <Button variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
                      <X className="w-4 h-4 mr-1" />
                      Clear
                    </Button>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {/* Topic Search */}
                <div>
                  <Label htmlFor="search" className="mb-2 block">Topic</Label>
                  <div className="relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="search"
                      placeholder="Search topics..."
                      value={searchTopic}
                      onChange={(e) => setSearchTopic(e.target.value)}
                      className="pl-10"
                    />
                  </div>
                </div>

                {/* Difficulty Filter */}
                <div>
                  <Label className="mb-2 block">Difficulty</Label>
                  <Select value={difficultyFilter} onValueChange={setDifficultyFilter}>
                    <SelectTrigger>
                      <SelectValue placeholder="All difficulties" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Difficulties</SelectItem>
                      <SelectItem value="easy">Easy</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="hard">Hard</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Date Range */}
                <div>
                  <Label className="mb-2 block">Time Period</Label>
                  <Select value={dateRange} onValueChange={setDateRange}>
                    <SelectTrigger>
                      <SelectValue placeholder="All time" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Time</SelectItem>
                      <SelectItem value="7days">Last 7 Days</SelectItem>
                      <SelectItem value="30days">Last 30 Days</SelectItem>
                      <SelectItem value="custom">Custom Range</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Custom Date Range */}
                {dateRange === "custom" && (
                  <div className="md:col-span-4 grid grid-cols-2 gap-4">
                    <div>
                      <Label className="mb-2 block">Start Date</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full justify-start text-left font-normal">
                            <Calendar className="mr-2 h-4 w-4" />
                            {startDate ? format(startDate, "PPP") : "Pick a date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <CalendarComponent
                            mode="single"
                            selected={startDate}
                            onSelect={setStartDate}
                            initialFocus
                            className="pointer-events-auto"
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    <div>
                      <Label className="mb-2 block">End Date</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-full justify-start text-left font-normal">
                            <Calendar className="mr-2 h-4 w-4" />
                            {endDate ? format(endDate, "PPP") : "Pick a date"}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <CalendarComponent
                            mode="single"
                            selected={endDate}
                            onSelect={setEndDate}
                            initialFocus
                            className="pointer-events-auto"
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Results List */}
          {isLoading ? (
            <div className="flex justify-center py-12">
              <LoadingSpinner />
            </div>
          ) : filteredResults.length === 0 ? (
            <EmptyState
              icon={History}
              title={hasActiveFilters ? "No results match your filters" : "No test history yet"}
              description={hasActiveFilters ? "Try adjusting your filters to see more results." : "Complete some tests to see your history here."}
            />
          ) : (
            <motion.div variants={containerVariants} className="space-y-4">
              {filteredResults.map((result, index) => {
                const scorePercentage = Math.round((result.correct_answers / result.total_questions) * 100);
                return (
                  <motion.div key={result.id} variants={itemVariants}>
                    <Card variant="interactive" className="overflow-hidden">
                      <CardContent className="p-6">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="font-heading text-lg font-semibold">{result.topic}</h3>
                              <Badge variant="outline" className={getDifficultyColor(result.difficulty)}>
                                {result.difficulty}
                              </Badge>
                            </div>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground">
                              <span className="flex items-center gap-1">
                                <Calendar className="w-4 h-4" />
                                {format(new Date(result.created_at), "MMM d, yyyy")}
                              </span>
                              {result.time_taken_seconds && (
                                <span className="flex items-center gap-1">
                                  <Clock className="w-4 h-4" />
                                  {Math.floor(result.time_taken_seconds / 60)}:{(result.time_taken_seconds % 60).toString().padStart(2, "0")}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-6">
                            <div className="text-center">
                              <div className="flex items-center gap-1">
                                <Target className="w-4 h-4 text-muted-foreground" />
                                <span className="text-sm text-muted-foreground">Score</span>
                              </div>
                              <div className="font-bold">
                                {result.correct_answers}/{result.total_questions}
                              </div>
                            </div>
                            <div className="text-center">
                              <div className="flex items-center gap-1">
                                <Trophy className="w-4 h-4 text-muted-foreground" />
                                <span className="text-sm text-muted-foreground">Percentage</span>
                              </div>
                              <div className={cn("text-2xl font-bold", getScoreColor(scorePercentage))}>
                                {scorePercentage}%
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </motion.div>
      </div>
    </MainLayout>
  );
}
