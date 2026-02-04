import { useEffect, useState, useMemo } from "react";
import { motion, Variants } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Clock,
  Trophy,
  TrendingUp,
  Calendar,
  Play,
  CheckCircle2,
  ExternalLink,
  Target,
  Plus,
  BarChart3,
  LineChart as LineChartIcon,
  Activity,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { MainLayout } from "@/components/layout/MainLayout";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmptyState } from "@/components/ui/EmptyState";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { OnboardingProvider } from "@/components/onboarding/OnboardingProvider";
import { PerformanceAnalytics } from "@/components/dashboard/PerformanceAnalytics";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  Legend,
} from "recharts";
import { format } from "date-fns";

interface StudyPlan {
  id: string;
  subject: string;
  current_level: string;
  target_goal: string;
  weekly_hours: number;
  learning_style: string;
  status: string;
  created_at: string;
}

interface TestResult {
  id: string;
  topic: string;
  difficulty: string;
  total_questions: number;
  correct_answers: number;
  time_taken_seconds: number | null;
  created_at: string;
}

interface StudyProgress {
  id: string;
  date: string;
  hours_studied: number;
  topics_completed: number;
}

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.5,
    },
  },
};

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [studyPlans, setStudyPlans] = useState<StudyPlan[]>([]);
  const [testResults, setTestResults] = useState<TestResult[]>([]);
  const [studyProgress, setStudyProgress] = useState<StudyProgress[]>([]);
  const [activeTab, setActiveTab] = useState<"overview" | "analytics">("overview");

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    setIsLoading(true);

    try {
      // Fetch study plans
      const { data: plans } = await supabase
        .from("study_plans")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      // Fetch ALL test results for charts
      const { data: tests } = await supabase
        .from("test_results")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true });

      // Fetch ALL study progress for analytics
      const { data: progress } = await supabase
        .from("study_progress")
        .select("*")
        .eq("user_id", user.id)
        .order("date", { ascending: true });

      setStudyPlans(plans || []);
      setTestResults(tests || []);
      setStudyProgress(progress || []);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    } finally {
      setIsLoading(false);
    }
  };

  // Calculate stats
  // Filter recent progress for overview (last 7 days)
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recentProgress = studyProgress.filter(p => new Date(p.date) >= sevenDaysAgo);
  
  const totalHours = recentProgress.reduce((acc, p) => acc + Number(p.hours_studied), 0);
  const completedTopics = recentProgress.reduce((acc, p) => acc + p.topics_completed, 0);
  const totalTests = testResults.length;
  const averageScore = testResults.length > 0
    ? Math.round(
        testResults.reduce((acc, t) => acc + (t.correct_answers / t.total_questions) * 100, 0) /
          testResults.length
      )
    : 0;

  // Weekly progress data (for overview)
  const weekDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const weeklyProgress = weekDays.map((day, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const dateStr = date.toISOString().split("T")[0];
    const dayProgress = recentProgress.find((p) => p.date === dateStr);
    return {
      day,
      hours: dayProgress ? Number(dayProgress.hours_studied) : 0,
    };
  });
  const maxHours = Math.max(...weeklyProgress.map((d) => d.hours), 1);

  // Score trends over time chart data
  const scoreTrendData = useMemo(() => {
    if (testResults.length === 0) return [];
    
    return testResults.slice(-10).map((test) => ({
      date: format(new Date(test.created_at), "MMM d"),
      score: Math.round((test.correct_answers / test.total_questions) * 100),
      topic: test.topic,
    }));
  }, [testResults]);

  // Performance by topic chart data
  const topicPerformanceData = useMemo(() => {
    if (testResults.length === 0) return [];

    const topicStats: Record<string, { total: number; correct: number; count: number }> = {};
    
    testResults.forEach((test) => {
      const topic = test.topic;
      if (!topicStats[topic]) {
        topicStats[topic] = { total: 0, correct: 0, count: 0 };
      }
      topicStats[topic].total += test.total_questions;
      topicStats[topic].correct += test.correct_answers;
      topicStats[topic].count += 1;
    });

    return Object.entries(topicStats)
      .map(([topic, stats]) => ({
        topic: topic.length > 15 ? topic.slice(0, 15) + "..." : topic,
        fullTopic: topic,
        avgScore: Math.round((stats.correct / stats.total) * 100),
        tests: stats.count,
      }))
      .sort((a, b) => b.tests - a.tests)
      .slice(0, 6);
  }, [testResults]);

  // Colors for the bar chart
  const CHART_COLORS = ["hsl(var(--primary))", "hsl(var(--accent))", "hsl(262, 83%, 58%)", "hsl(199, 89%, 48%)", "hsl(47, 100%, 50%)", "hsl(340, 82%, 52%)"];

  const getScoreColor = (score: number) => {
    if (score >= 80) return "hsl(var(--accent))";
    if (score >= 60) return "hsl(var(--primary))";
    if (score >= 40) return "hsl(47, 100%, 50%)";
    return "hsl(var(--destructive))";
  };

  if (isLoading) {
    return (
      <MainLayout>
        <div className="container mx-auto px-4 py-12 flex items-center justify-center min-h-[60vh]">
          <div className="flex flex-col items-center gap-4">
            <LoadingSpinner size="lg" />
            <p className="text-muted-foreground">Loading your dashboard...</p>
          </div>
        </div>
      </MainLayout>
    );
  }

  const hasData = studyPlans.length > 0 || testResults.length > 0 || studyProgress.length > 0;

  return (
    <MainLayout>
      <div className="container mx-auto px-4 py-12">
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          {/* Header */}
          <motion.div variants={itemVariants} className="mb-8">
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <LayoutDashboard className="w-8 h-8 text-primary" />
                  <h1 className="font-heading text-3xl md:text-4xl font-bold">
                    Learning Dashboard
                  </h1>
                </div>
                <p className="text-muted-foreground">
                  Track your progress and stay on top of your learning journey
                </p>
              </div>
              <Button variant="gradient" onClick={() => navigate("/study-plan")} className="hidden md:flex gap-2">
                <Plus className="w-4 h-4" />
                New Study Plan
              </Button>
            </div>
          </motion.div>

          {!hasData ? (
            <motion.div variants={itemVariants}>
              <EmptyState
                icon={BookOpen}
                title="No learning data yet"
                description="Create your first study plan to start tracking your progress and unlock personalized insights."
                actionLabel="Create Study Plan"
                onAction={() => navigate("/study-plan")}
              />
            </motion.div>
          ) : (
            <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as "overview" | "analytics")} className="space-y-6">
              <motion.div variants={itemVariants}>
                <TabsList className="grid w-full grid-cols-2 max-w-md">
                  <TabsTrigger value="overview" className="gap-2">
                    <LayoutDashboard className="w-4 h-4" />
                    Overview
                  </TabsTrigger>
                  <TabsTrigger value="analytics" className="gap-2">
                    <Activity className="w-4 h-4" />
                    Analytics
                  </TabsTrigger>
                </TabsList>
              </motion.div>

              {/* Overview Tab */}
              <TabsContent value="overview" className="space-y-6 mt-0">
                {/* Stats Grid */}
                <motion.div
                  variants={itemVariants}
                  className="grid grid-cols-2 lg:grid-cols-4 gap-4"
                  data-onboarding="stats"
                >
                <Card variant="glow">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <Clock className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="text-3xl font-bold mb-1">{totalHours.toFixed(1)}h</div>
                    <div className="text-sm text-muted-foreground">Total Study Time</div>
                  </CardContent>
                </Card>

                <Card variant="glow">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <BookOpen className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="text-3xl font-bold mb-1">{studyPlans.length}</div>
                    <div className="text-sm text-muted-foreground">Active Study Plans</div>
                  </CardContent>
                </Card>

                <Card variant="glow">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <Trophy className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="text-3xl font-bold mb-1">{totalTests}</div>
                    <div className="text-sm text-muted-foreground">Tests Completed</div>
                  </CardContent>
                </Card>

                <Card variant="glow">
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between mb-2">
                      <TrendingUp className="w-5 h-5 text-muted-foreground" />
                    </div>
                    <div className="text-3xl font-bold mb-1">{averageScore}%</div>
                    <div className="text-sm text-muted-foreground">Average Score</div>
                  </CardContent>
                </Card>
              </motion.div>

              {/* Main Content Grid */}
              <div className="grid lg:grid-cols-3 gap-6">
                {/* Left Column - Progress & Chart */}
                <motion.div variants={itemVariants} className="lg:col-span-2 space-y-6">
                  {/* Weekly Activity Chart */}
                  <Card variant="elevated">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Calendar className="w-5 h-5 text-primary" />
                        This Week's Activity
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-end justify-between gap-2 h-40">
                        {weeklyProgress.map((day, i) => (
                          <div key={i} className="flex flex-col items-center gap-2 flex-1">
                            <div
                              className="w-full rounded-t-lg gradient-primary transition-all hover:opacity-80"
                              style={{
                                height: `${(day.hours / maxHours) * 100}%`,
                                minHeight: day.hours > 0 ? "8px" : "4px",
                                opacity: day.hours > 0 ? 1 : 0.3,
                              }}
                            />
                            <span className="text-xs text-muted-foreground">{day.day}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 pt-4 border-t border-border flex items-center justify-between text-sm">
                        <span className="text-muted-foreground">
                          Total this week:{" "}
                          <span className="text-foreground font-medium">
                            {weeklyProgress.reduce((acc, d) => acc + d.hours, 0).toFixed(1)}h
                          </span>
                        </span>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Score Trends Chart */}
                  {testResults.length > 0 && (
                    <Card variant="elevated">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <LineChartIcon className="w-5 h-5 text-primary" />
                          Score Trends Over Time
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={scoreTrendData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                              <XAxis
                                dataKey="date"
                                stroke="hsl(var(--muted-foreground))"
                                fontSize={12}
                                tickLine={false}
                              />
                              <YAxis
                                domain={[0, 100]}
                                stroke="hsl(var(--muted-foreground))"
                                fontSize={12}
                                tickLine={false}
                                tickFormatter={(value) => `${value}%`}
                              />
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: "hsl(var(--card))",
                                  border: "1px solid hsl(var(--border))",
                                  borderRadius: "8px",
                                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                                }}
                                labelStyle={{ color: "hsl(var(--foreground))" }}
                                formatter={(value: number, name: string, props: any) => [
                                  `${value}%`,
                                  props.payload.topic,
                                ]}
                              />
                              <Line
                                type="monotone"
                                dataKey="score"
                                stroke="hsl(var(--primary))"
                                strokeWidth={3}
                                dot={{ fill: "hsl(var(--primary))", strokeWidth: 2, r: 4 }}
                                activeDot={{ r: 6, fill: "hsl(var(--accent))" }}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                        <p className="text-xs text-muted-foreground mt-2 text-center">
                          Showing your last {scoreTrendData.length} test scores
                        </p>
                      </CardContent>
                    </Card>
                  )}

                  {/* Performance by Topic Chart */}
                  {topicPerformanceData.length > 0 && (
                    <Card variant="elevated">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <BarChart3 className="w-5 h-5 text-primary" />
                          Performance by Topic
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={topicPerformanceData} layout="vertical" margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={true} vertical={false} />
                              <XAxis
                                type="number"
                                domain={[0, 100]}
                                stroke="hsl(var(--muted-foreground))"
                                fontSize={12}
                                tickLine={false}
                                tickFormatter={(value) => `${value}%`}
                              />
                              <YAxis
                                type="category"
                                dataKey="topic"
                                stroke="hsl(var(--muted-foreground))"
                                fontSize={11}
                                tickLine={false}
                                width={80}
                              />
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: "hsl(var(--card))",
                                  border: "1px solid hsl(var(--border))",
                                  borderRadius: "8px",
                                  boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                                }}
                                labelStyle={{ color: "hsl(var(--foreground))" }}
                                formatter={(value: number, name: string, props: any) => [
                                  `${value}% (${props.payload.tests} tests)`,
                                  "Avg Score",
                                ]}
                                labelFormatter={(label) => {
                                  const item = topicPerformanceData.find((d) => d.topic === label);
                                  return item?.fullTopic || label;
                                }}
                              />
                              <Bar dataKey="avgScore" radius={[0, 4, 4, 0]}>
                                {topicPerformanceData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={getScoreColor(entry.avgScore)} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                        <p className="text-xs text-muted-foreground mt-2 text-center">
                          Average scores across {topicPerformanceData.length} topics
                        </p>
                      </CardContent>
                    </Card>
                  )}

                  {/* Study Plans */}
                  <Card variant="elevated" data-onboarding="study-plans">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <BookOpen className="w-5 h-5 text-primary" />
                        Your Study Plans
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {studyPlans.length === 0 ? (
                        <p className="text-muted-foreground text-center py-8">
                          No study plans yet. Create one to get started!
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {studyPlans.slice(0, 3).map((plan) => (
                            <div
                              key={plan.id}
                              className="flex items-center gap-4 p-4 rounded-lg bg-secondary/50 hover:bg-secondary transition-colors"
                            >
                              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                                <BookOpen className="w-5 h-5 text-primary" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="font-medium truncate">{plan.subject}</div>
                                <div className="text-sm text-muted-foreground">
                                  {plan.current_level} → {plan.target_goal}
                                </div>
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {plan.weekly_hours}h/week
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Recent Test Results */}
                  <Card variant="elevated">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-primary" />
                        Recent Test Results
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {testResults.length === 0 ? (
                        <div className="text-center py-8">
                          <p className="text-muted-foreground mb-4">No tests taken yet.</p>
                          <Button variant="outline" onClick={() => navigate("/test-generation")}>
                            Take a Practice Test
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {[...testResults].reverse().slice(0, 5).map((test) => {
                            const score = Math.round((test.correct_answers / test.total_questions) * 100);
                            return (
                              <div
                                key={test.id}
                                className="flex items-center gap-4 p-4 rounded-lg bg-secondary/50"
                              >
                                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                                  score >= 80 ? "bg-accent/20" : score >= 60 ? "bg-primary/20" : "bg-destructive/20"
                                }`}>
                                  {score >= 80 ? (
                                    <CheckCircle2 className="w-5 h-5 text-accent" />
                                  ) : (
                                    <Target className="w-5 h-5 text-primary" />
                                  )}
                                </div>
                                <div className="flex-1">
                                  <div className="font-medium">{test.topic}</div>
                                  <div className="text-sm text-muted-foreground capitalize">
                                    {test.difficulty} • {test.correct_answers}/{test.total_questions} correct
                                  </div>
                                </div>
                                <div className={`text-lg font-bold ${
                                  score >= 80 ? "text-accent" : score >= 60 ? "text-foreground" : "text-destructive"
                                }`}>
                                  {score}%
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </motion.div>

                {/* Right Column */}
                <motion.div variants={itemVariants} className="space-y-6">
                  {/* Quick Actions */}
                  {/* Onboarding Provider for new users */}
                  <OnboardingProvider />
                  <Card variant="gradient" data-onboarding="quick-actions">
                    <CardContent className="p-6">
                      <h3 className="font-heading font-semibold mb-4">Quick Actions</h3>
                      <div className="space-y-2">
                        <Button variant="secondary" className="w-full justify-start gap-2" onClick={() => navigate("/study-plan")}>
                          <Plus className="w-4 h-4" />
                          Create Study Plan
                        </Button>
                        <Button variant="secondary" className="w-full justify-start gap-2" onClick={() => navigate("/test-generation")}>
                          <BookOpen className="w-4 h-4" />
                          Take Practice Test
                        </Button>
                      </div>
                    </CardContent>
                  </Card>

                  {/* Overall Progress */}
                  {studyPlans.length > 0 && (
                    <Card variant="elevated">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <Target className="w-5 h-5 text-primary" />
                          Learning Focus
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="flex items-center justify-center mb-4">
                          <ProgressRing
                            progress={Math.min((totalTests / 10) * 100, 100)}
                            size={120}
                            strokeWidth={10}
                            variant="gradient"
                          />
                        </div>
                        <div className="text-center">
                          <p className="font-medium">{studyPlans[0]?.subject}</p>
                          <p className="text-sm text-muted-foreground mt-1">
                            {studyPlans[0]?.learning_style} learner
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </motion.div>
              </div>
              </TabsContent>

              {/* Analytics Tab */}
              <TabsContent value="analytics" className="mt-0">
                <PerformanceAnalytics 
                  testResults={testResults} 
                  studyProgress={studyProgress} 
                />
              </TabsContent>
            </Tabs>
          )}
        </motion.div>
      </div>
    </MainLayout>
  );
}
