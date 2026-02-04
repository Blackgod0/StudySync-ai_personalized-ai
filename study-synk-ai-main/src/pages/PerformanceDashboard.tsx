import { useState } from "react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  TrendingUp,
  Brain,
  Target,
  Zap,
  Award,
  Clock,
  BookOpen,
  BarChart3,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from "lucide-react";
import { MainLayout } from "@/components/layout/MainLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { format, subDays, differenceInDays, parseISO } from "date-fns";
import { MasteryProgressChart } from "@/components/analytics/MasteryProgressChart";
import { LearningVelocityChart } from "@/components/analytics/LearningVelocityChart";
import { ExamReadinessGauge } from "@/components/analytics/ExamReadinessGauge";
import { TopicMasteryGrid } from "@/components/analytics/TopicMasteryGrid";
import { WeeklyActivityHeatmap } from "@/components/analytics/WeeklyActivityHeatmap";
import { StrengthsWeaknessesPanel } from "@/components/analytics/StrengthsWeaknessesPanel";
import { AIInsightPanel } from "@/components/analytics/AIInsightPanel";
import { KPICard } from "@/components/analytics/KPICard";
import { PerformanceReportGenerator } from "@/components/analytics/PerformanceReportGenerator";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export default function PerformanceDashboard() {
  const { user } = useAuth();
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "90d">("30d");

  const daysBack = timeRange === "7d" ? 7 : timeRange === "30d" ? 30 : 90;
  const startDate = format(subDays(new Date(), daysBack), "yyyy-MM-dd");

  // Fetch test results
  const { data: testResults = [] } = useQuery({
    queryKey: ["test-results-analytics", user?.id, startDate],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("test_results")
        .select("*")
        .eq("user_id", user.id)
        .gte("created_at", startDate)
        .order("created_at", { ascending: true });
      return data || [];
    },
    enabled: !!user,
  });

  // Fetch coding skills
  const { data: codingSkills = [] } = useQuery({
    queryKey: ["coding-skills-analytics", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("coding_skills")
        .select("*")
        .eq("user_id", user.id)
        .order("last_practiced_at", { ascending: false });
      return data || [];
    },
    enabled: !!user,
  });

  // Fetch coding submissions
  const { data: codingSubmissions = [] } = useQuery({
    queryKey: ["coding-submissions-analytics", user?.id, startDate],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("coding_submissions")
        .select("*")
        .eq("user_id", user.id)
        .gte("created_at", startDate)
        .order("created_at", { ascending: true });
      return data || [];
    },
    enabled: !!user,
  });

  // Fetch study progress
  const { data: studyProgress = [] } = useQuery({
    queryKey: ["study-progress-analytics", user?.id, startDate],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("study_progress")
        .select("*")
        .eq("user_id", user.id)
        .gte("date", startDate)
        .order("date", { ascending: true });
      return data || [];
    },
    enabled: !!user,
  });

  // Fetch active study plans
  const { data: studyPlans = [] } = useQuery({
    queryKey: ["study-plans-analytics", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("study_plans")
        .select("*")
        .eq("user_id", user.id)
        .eq("status", "active");
      return data || [];
    },
    enabled: !!user,
  });

  // Calculate key metrics
  const calculateMetrics = () => {
    // Overall test accuracy
    const totalQuestions = testResults.reduce((sum, t) => sum + t.total_questions, 0);
    const totalCorrect = testResults.reduce((sum, t) => sum + t.correct_answers, 0);
    const overallAccuracy = totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0;

    // Coding pass rate
    const codingPassRate = codingSubmissions.length > 0
      ? (codingSubmissions.filter(s => s.passed).length / codingSubmissions.length) * 100
      : 0;

    // Total study hours
    const totalStudyHours = studyProgress.reduce((sum, p) => sum + Number(p.hours_studied || 0), 0);

    // Learning velocity (topics/skills improved per week)
    const weeksInRange = Math.max(1, daysBack / 7);
    const skillsImproved = codingSkills.filter(s => 
      s.last_practiced_at && 
      new Date(s.last_practiced_at) >= subDays(new Date(), daysBack) &&
      s.mastery_level !== "beginner"
    ).length;
    const learningVelocity = skillsImproved / weeksInRange;

    // Calculate trend (comparing to previous period)
    const previousStartDate = format(subDays(new Date(), daysBack * 2), "yyyy-MM-dd");
    const previousTests = testResults.filter(t => 
      t.created_at >= previousStartDate && t.created_at < startDate
    );
    const previousAccuracy = previousTests.length > 0
      ? (previousTests.reduce((sum, t) => sum + t.correct_answers, 0) / 
         previousTests.reduce((sum, t) => sum + t.total_questions, 0)) * 100
      : overallAccuracy;
    
    const accuracyTrend = overallAccuracy - previousAccuracy;

    // Mastery distribution
    const masteryLevels = codingSkills.reduce((acc, s) => {
      acc[s.mastery_level] = (acc[s.mastery_level] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    // Exam readiness calculation
    const examReadiness = calculateExamReadiness();

    return {
      overallAccuracy,
      accuracyTrend,
      codingPassRate,
      totalStudyHours,
      learningVelocity,
      masteryLevels,
      examReadiness,
      totalTests: testResults.length,
      totalCodingProblems: codingSubmissions.length,
    };
  };

  const calculateExamReadiness = () => {
    // Factors for exam readiness
    let readinessScore = 0;
    let factors: { name: string; score: number; weight: number; status: "good" | "warning" | "critical" }[] = [];

    // 1. Test performance (30%)
    const totalQuestions = testResults.reduce((sum, t) => sum + t.total_questions, 0);
    const totalCorrect = testResults.reduce((sum, t) => sum + t.correct_answers, 0);
    const testAccuracy = totalQuestions > 0 ? (totalCorrect / totalQuestions) * 100 : 0;
    const testScore = Math.min(100, testAccuracy * 1.1); // Slight boost for good scores
    factors.push({
      name: "Test Performance",
      score: testScore,
      weight: 30,
      status: testScore >= 70 ? "good" : testScore >= 50 ? "warning" : "critical",
    });
    readinessScore += testScore * 0.3;

    // 2. Coding proficiency (25%)
    const expertProficient = codingSkills.filter(s => 
      s.mastery_level === "expert" || s.mastery_level === "proficient"
    ).length;
    const codingScore = codingSkills.length > 0 
      ? (expertProficient / codingSkills.length) * 100 
      : 0;
    factors.push({
      name: "Coding Mastery",
      score: codingScore,
      weight: 25,
      status: codingScore >= 60 ? "good" : codingScore >= 30 ? "warning" : "critical",
    });
    readinessScore += codingScore * 0.25;

    // 3. Study consistency (20%)
    const studyDays = new Set(studyProgress.map(p => p.date)).size;
    const expectedDays = Math.min(daysBack, 30);
    const consistencyScore = Math.min(100, (studyDays / expectedDays) * 100 * 1.2);
    factors.push({
      name: "Study Consistency",
      score: consistencyScore,
      weight: 20,
      status: consistencyScore >= 70 ? "good" : consistencyScore >= 40 ? "warning" : "critical",
    });
    readinessScore += consistencyScore * 0.2;

    // 4. Topic coverage (15%)
    const uniqueTopics = new Set([
      ...testResults.map(t => t.topic),
      ...codingSkills.map(s => s.topic),
    ]).size;
    const coverageScore = Math.min(100, uniqueTopics * 10);
    factors.push({
      name: "Topic Coverage",
      score: coverageScore,
      weight: 15,
      status: coverageScore >= 70 ? "good" : coverageScore >= 40 ? "warning" : "critical",
    });
    readinessScore += coverageScore * 0.15;

    // 5. Recent activity (10%)
    const recentActivity = testResults.filter(t => 
      differenceInDays(new Date(), parseISO(t.created_at)) <= 7
    ).length + codingSubmissions.filter(s => 
      differenceInDays(new Date(), parseISO(s.created_at)) <= 7
    ).length;
    const activityScore = Math.min(100, recentActivity * 15);
    factors.push({
      name: "Recent Activity",
      score: activityScore,
      weight: 10,
      status: activityScore >= 60 ? "good" : activityScore >= 30 ? "warning" : "critical",
    });
    readinessScore += activityScore * 0.1;

    return { score: Math.round(readinessScore), factors };
  };

  const metrics = calculateMetrics();

  const getTrendIcon = (trend: number) => {
    if (trend > 2) return <ArrowUpRight className="w-4 h-4 text-accent" />;
    if (trend < -2) return <ArrowDownRight className="w-4 h-4 text-destructive" />;
    return <Minus className="w-4 h-4 text-muted-foreground" />;
  };

  // Determine AI status for KPI cards
  const getAccuracyStatus = () => {
    if (metrics.accuracyTrend > 5) return "improving";
    if (metrics.accuracyTrend < -5) return "needs_attention";
    if (metrics.overallAccuracy >= 70) return "on_track";
    return "stable";
  };

  const getCodingStatus = () => {
    if (metrics.codingPassRate >= 80) return "on_track";
    if (metrics.codingPassRate >= 60) return "stable";
    return "needs_attention";
  };

  const getReadinessStatus = () => {
    if (metrics.examReadiness.score >= 70) return "on_track";
    if (metrics.examReadiness.score >= 50) return "stable";
    return "needs_attention";
  };

  return (
    <MainLayout>
      <div className="container mx-auto px-4 py-8">
        <motion.div variants={containerVariants} initial="hidden" animate="visible">
          {/* Header */}
          <motion.div variants={itemVariants} className="mb-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="font-heading text-3xl font-bold mb-2">Performance Dashboard</h1>
                <p className="text-muted-foreground">
                  Track your learning progress, mastery levels, and exam readiness
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex gap-1 bg-secondary/50 rounded-lg p-1">
                  {(["7d", "30d", "90d"] as const).map((range) => (
                    <button
                      key={range}
                      onClick={() => setTimeRange(range)}
                      className={cn(
                        "px-4 py-2 rounded-md text-sm font-medium transition-all",
                        timeRange === range
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                      )}
                    >
                      {range === "7d" ? "7 Days" : range === "30d" ? "30 Days" : "90 Days"}
                    </button>
                  ))}
                </div>
                <PerformanceReportGenerator
                  metrics={metrics}
                  codingSkills={codingSkills}
                  testResults={testResults}
                  studyProgress={studyProgress}
                  timeRange={timeRange}
                  studentName={user?.email?.split("@")[0] || "Student"}
                />
              </div>
            </div>
          </motion.div>

          {/* AI Insight Panel */}
          <motion.div variants={itemVariants} className="mb-6">
            <AIInsightPanel
              metrics={metrics}
              studyProgress={studyProgress}
              codingSkills={codingSkills}
              timeRange={timeRange}
            />
          </motion.div>

          {/* Key Metrics Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <KPICard
              icon={<Target className="w-5 h-5 text-primary" />}
              value={metrics.overallAccuracy.toFixed(1)}
              suffix="%"
              label="Test Accuracy"
              trend={metrics.accuracyTrend}
              trendLabel="vs previous period"
              aiStatus={getAccuracyStatus()}
              delay={0}
            />
            <KPICard
              icon={<Zap className="w-5 h-5 text-accent" />}
              value={metrics.codingPassRate.toFixed(0)}
              suffix="%"
              label="Coding Pass Rate"
              trend={metrics.learningVelocity > 1 ? 5 : metrics.learningVelocity > 0.5 ? 2 : -2}
              trendLabel={`${metrics.learningVelocity.toFixed(1)} skills/wk`}
              aiStatus={getCodingStatus()}
              delay={0.1}
            />
            <KPICard
              icon={<Clock className="w-5 h-5 text-primary" />}
              value={metrics.totalStudyHours.toFixed(1)}
              suffix="h"
              label="Study Time"
              trendLabel={`${(metrics.totalStudyHours / Math.max(daysBack / 7, 1)).toFixed(1)}h/week avg`}
              delay={0.2}
            />
            <KPICard
              icon={<Award className="w-5 h-5 text-accent" />}
              value={metrics.examReadiness.score}
              suffix="%"
              label="Exam Readiness"
              aiStatus={getReadinessStatus()}
              delay={0.3}
            />
          </div>

          {/* Main Content */}
          <Tabs defaultValue="overview" className="space-y-6">
            <TabsList className="bg-secondary/50">
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="mastery">Mastery</TabsTrigger>
              <TabsTrigger value="velocity">Velocity</TabsTrigger>
              <TabsTrigger value="readiness">Exam Readiness</TabsTrigger>
            </TabsList>

            <TabsContent value="overview" className="space-y-6">
              <div className="grid lg:grid-cols-2 gap-6">
                <motion.div variants={itemVariants}>
                  <MasteryProgressChart 
                    codingSkills={codingSkills} 
                    testResults={testResults}
                  />
                </motion.div>
                <motion.div variants={itemVariants}>
                  <LearningVelocityChart 
                    testResults={testResults}
                    codingSubmissions={codingSubmissions}
                    studyProgress={studyProgress}
                    daysBack={daysBack}
                  />
                </motion.div>
              </div>

              <motion.div variants={itemVariants}>
                <WeeklyActivityHeatmap 
                  testResults={testResults}
                  codingSubmissions={codingSubmissions}
                  studyProgress={studyProgress}
                />
              </motion.div>

              <motion.div variants={itemVariants}>
                <StrengthsWeaknessesPanel 
                  codingSkills={codingSkills}
                  testResults={testResults}
                />
              </motion.div>
            </TabsContent>

            <TabsContent value="mastery" className="space-y-6">
              <motion.div variants={itemVariants}>
                <TopicMasteryGrid codingSkills={codingSkills} />
              </motion.div>

              <motion.div variants={itemVariants}>
                <Card variant="elevated">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Brain className="w-5 h-5 text-primary" />
                      Mastery Distribution
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {["expert", "proficient", "practicing", "learning", "beginner"].map((level) => {
                        const count = metrics.masteryLevels[level] || 0;
                        const total = codingSkills.length || 1;
                        const percent = (count / total) * 100;
                        const colors: Record<string, string> = {
                          expert: "bg-accent",
                          proficient: "bg-primary",
                          practicing: "bg-primary/70",
                          learning: "bg-primary/50",
                          beginner: "bg-muted",
                        };
                        return (
                          <div key={level}>
                            <div className="flex justify-between text-sm mb-1">
                              <span className="capitalize font-medium">{level}</span>
                              <span className="text-muted-foreground">{count} topics ({percent.toFixed(0)}%)</span>
                            </div>
                            <div className="h-3 bg-secondary rounded-full overflow-hidden">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${percent}%` }}
                                transition={{ duration: 0.8, delay: 0.2 }}
                                className={cn("h-full rounded-full", colors[level])}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            </TabsContent>

            <TabsContent value="velocity" className="space-y-6">
              <div className="grid lg:grid-cols-3 gap-6">
                <motion.div variants={itemVariants}>
                  <Card variant="glow">
                    <CardContent className="p-6 text-center">
                      <TrendingUp className="w-10 h-10 text-primary mx-auto mb-4" />
                      <p className="text-4xl font-bold mb-2">
                        {metrics.learningVelocity.toFixed(1)}
                      </p>
                      <p className="text-muted-foreground">Skills Improved / Week</p>
                    </CardContent>
                  </Card>
                </motion.div>

                <motion.div variants={itemVariants}>
                  <Card variant="elevated">
                    <CardContent className="p-6 text-center">
                      <BookOpen className="w-10 h-10 text-primary mx-auto mb-4" />
                      <p className="text-4xl font-bold mb-2">{metrics.totalTests}</p>
                      <p className="text-muted-foreground">Tests Completed</p>
                    </CardContent>
                  </Card>
                </motion.div>

                <motion.div variants={itemVariants}>
                  <Card variant="elevated">
                    <CardContent className="p-6 text-center">
                      <Zap className="w-10 h-10 text-accent mx-auto mb-4" />
                      <p className="text-4xl font-bold mb-2">{metrics.totalCodingProblems}</p>
                      <p className="text-muted-foreground">Coding Problems</p>
                    </CardContent>
                  </Card>
                </motion.div>
              </div>

              <motion.div variants={itemVariants}>
                <LearningVelocityChart 
                  testResults={testResults}
                  codingSubmissions={codingSubmissions}
                  studyProgress={studyProgress}
                  daysBack={daysBack}
                  detailed
                />
              </motion.div>
            </TabsContent>

            <TabsContent value="readiness" className="space-y-6">
              <motion.div variants={itemVariants}>
                <ExamReadinessGauge 
                  readiness={metrics.examReadiness}
                  studyPlans={studyPlans}
                />
              </motion.div>
            </TabsContent>
          </Tabs>
        </motion.div>
      </div>
    </MainLayout>
  );
}
