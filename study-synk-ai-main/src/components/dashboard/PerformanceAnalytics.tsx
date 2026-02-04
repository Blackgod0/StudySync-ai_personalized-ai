import { useMemo } from "react";
import { motion } from "framer-motion";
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
  PieChart,
  Pie,
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  AreaChart,
  Area,
} from "recharts";
import { format, subDays, differenceInDays, startOfWeek, endOfWeek, eachDayOfInterval } from "date-fns";
import {
  TrendingUp,
  TrendingDown,
  Target,
  Clock,
  Flame,
  Award,
  AlertTriangle,
  CheckCircle2,
  BarChart3,
  PieChart as PieChartIcon,
  Activity,
  BookOpen,
  Zap,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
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

interface StudyProgress {
  id: string;
  date: string;
  hours_studied: number;
  topics_completed: number;
}

interface PerformanceAnalyticsProps {
  testResults: TestResult[];
  studyProgress: StudyProgress[];
}

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5 } },
};

export function PerformanceAnalytics({ testResults, studyProgress }: PerformanceAnalyticsProps) {
  // Calculate score trends with moving average
  const scoreTrendData = useMemo(() => {
    if (testResults.length === 0) return [];
    
    const data = testResults.slice(-20).map((test, index, arr) => {
      const score = Math.round((test.correct_answers / test.total_questions) * 100);
      
      // Calculate 3-test moving average
      const start = Math.max(0, index - 2);
      const window = arr.slice(start, index + 1);
      const movingAvg = Math.round(
        window.reduce((sum, t) => sum + (t.correct_answers / t.total_questions) * 100, 0) / window.length
      );
      
      return {
        date: format(new Date(test.created_at), "MMM d"),
        score,
        movingAvg,
        topic: test.topic,
        difficulty: test.difficulty,
      };
    });
    
    return data;
  }, [testResults]);

  // Topic performance for radar chart
  const topicRadarData = useMemo(() => {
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
        topic: topic.length > 12 ? topic.slice(0, 12) + "..." : topic,
        fullTopic: topic,
        score: Math.round((stats.correct / stats.total) * 100),
        tests: stats.count,
      }))
      .sort((a, b) => b.tests - a.tests)
      .slice(0, 8);
  }, [testResults]);

  // Strengths and weaknesses
  const { strengths, weaknesses } = useMemo(() => {
    if (topicRadarData.length === 0) return { strengths: [], weaknesses: [] };
    
    const sorted = [...topicRadarData].sort((a, b) => b.score - a.score);
    return {
      strengths: sorted.filter(t => t.score >= 70).slice(0, 3),
      weaknesses: sorted.filter(t => t.score < 70).sort((a, b) => a.score - b.score).slice(0, 3),
    };
  }, [topicRadarData]);

  // Difficulty distribution
  const difficultyData = useMemo(() => {
    if (testResults.length === 0) return [];
    
    const stats: Record<string, { total: number; correct: number; count: number }> = {};
    
    testResults.forEach((test) => {
      const diff = test.difficulty;
      if (!stats[diff]) {
        stats[diff] = { total: 0, correct: 0, count: 0 };
      }
      stats[diff].total += test.total_questions;
      stats[diff].correct += test.correct_answers;
      stats[diff].count += 1;
    });

    const order = ["easy", "medium", "hard"];
    return order
      .filter(d => stats[d])
      .map(diff => ({
        name: diff.charAt(0).toUpperCase() + diff.slice(1),
        value: stats[diff].count,
        score: Math.round((stats[diff].correct / stats[diff].total) * 100),
      }));
  }, [testResults]);

  // Study time by day of week
  const studyByDayOfWeek = useMemo(() => {
    const dayStats: Record<string, number> = {
      Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0
    };
    
    studyProgress.forEach((p) => {
      const day = format(new Date(p.date), "EEE");
      dayStats[day] += Number(p.hours_studied);
    });

    return Object.entries(dayStats).map(([day, hours]) => ({
      day,
      hours: Number(hours.toFixed(1)),
    }));
  }, [studyProgress]);

  // Study consistency streak
  const { currentStreak, longestStreak, totalDaysStudied } = useMemo(() => {
    if (studyProgress.length === 0) return { currentStreak: 0, longestStreak: 0, totalDaysStudied: 0 };
    
    const studyDates = new Set(studyProgress.map(p => p.date));
    const sortedDates = [...studyDates].sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    
    let longest = 0;
    let current = 0;
    let streak = 1;
    
    for (let i = 1; i < sortedDates.length; i++) {
      const prev = new Date(sortedDates[i - 1]);
      const curr = new Date(sortedDates[i]);
      const diff = differenceInDays(curr, prev);
      
      if (diff === 1) {
        streak++;
      } else {
        longest = Math.max(longest, streak);
        streak = 1;
      }
    }
    longest = Math.max(longest, streak);
    
    // Check current streak
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const yesterday = subDays(today, 1);
    
    if (studyDates.has(format(today, "yyyy-MM-dd"))) {
      current = 1;
      let checkDate = yesterday;
      while (studyDates.has(format(checkDate, "yyyy-MM-dd"))) {
        current++;
        checkDate = subDays(checkDate, 1);
      }
    } else if (studyDates.has(format(yesterday, "yyyy-MM-dd"))) {
      current = 1;
      let checkDate = subDays(yesterday, 1);
      while (studyDates.has(format(checkDate, "yyyy-MM-dd"))) {
        current++;
        checkDate = subDays(checkDate, 1);
      }
    }
    
    return { currentStreak: current, longestStreak: longest, totalDaysStudied: studyDates.size };
  }, [studyProgress]);

  // Weekly hours trend (last 4 weeks)
  const weeklyHoursTrend = useMemo(() => {
    const weeks: { week: string; hours: number }[] = [];
    const today = new Date();
    
    for (let i = 3; i >= 0; i--) {
      const weekStart = startOfWeek(subDays(today, i * 7));
      const weekEnd = endOfWeek(weekStart);
      const weekLabel = format(weekStart, "MMM d");
      
      const weekHours = studyProgress
        .filter((p) => {
          const date = new Date(p.date);
          return date >= weekStart && date <= weekEnd;
        })
        .reduce((sum, p) => sum + Number(p.hours_studied), 0);
      
      weeks.push({ week: weekLabel, hours: Number(weekHours.toFixed(1)) });
    }
    
    return weeks;
  }, [studyProgress]);

  // Overall improvement calculation
  const improvement = useMemo(() => {
    if (testResults.length < 4) return null;
    
    const half = Math.floor(testResults.length / 2);
    const firstHalf = testResults.slice(0, half);
    const secondHalf = testResults.slice(half);
    
    const firstAvg = firstHalf.reduce((sum, t) => sum + (t.correct_answers / t.total_questions) * 100, 0) / firstHalf.length;
    const secondAvg = secondHalf.reduce((sum, t) => sum + (t.correct_answers / t.total_questions) * 100, 0) / secondHalf.length;
    
    return Math.round(secondAvg - firstAvg);
  }, [testResults]);

  // Colors
  const CHART_COLORS = {
    primary: "hsl(var(--primary))",
    accent: "hsl(var(--accent))",
    muted: "hsl(var(--muted-foreground))",
    success: "hsl(142, 76%, 36%)",
    warning: "hsl(47, 100%, 50%)",
    danger: "hsl(var(--destructive))",
  };

  const PIE_COLORS = ["hsl(142, 76%, 36%)", "hsl(var(--primary))", "hsl(var(--destructive))"];

  if (testResults.length === 0 && studyProgress.length === 0) {
    return (
      <Card variant="glass" className="text-center py-12">
        <CardContent>
          <Activity className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="font-heading text-lg font-semibold mb-2">No Analytics Data Yet</h3>
          <p className="text-muted-foreground">
            Take some practice tests and log study time to see your performance analytics.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Key Metrics Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Current Streak */}
        <motion.div variants={itemVariants}>
          <Card variant="glow">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-orange-500 mb-2">
                <Flame className="w-5 h-5" />
                <span className="text-sm font-medium">Streak</span>
              </div>
              <div className="text-3xl font-bold">{currentStreak}</div>
              <div className="text-xs text-muted-foreground">
                {currentStreak === 1 ? "day" : "days"} in a row
              </div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Longest Streak */}
        <motion.div variants={itemVariants}>
          <Card variant="glow">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-primary mb-2">
                <Award className="w-5 h-5" />
                <span className="text-sm font-medium">Best Streak</span>
              </div>
              <div className="text-3xl font-bold">{longestStreak}</div>
              <div className="text-xs text-muted-foreground">days record</div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Improvement */}
        <motion.div variants={itemVariants}>
          <Card variant="glow">
            <CardContent className="p-4">
              <div className={cn(
                "flex items-center gap-2 mb-2",
                improvement !== null && improvement >= 0 ? "text-accent" : "text-destructive"
              )}>
                {improvement !== null && improvement >= 0 ? (
                  <TrendingUp className="w-5 h-5" />
                ) : (
                  <TrendingDown className="w-5 h-5" />
                )}
                <span className="text-sm font-medium">Improvement</span>
              </div>
              <div className="text-3xl font-bold">
                {improvement !== null ? `${improvement >= 0 ? "+" : ""}${improvement}%` : "—"}
              </div>
              <div className="text-xs text-muted-foreground">vs earlier tests</div>
            </CardContent>
          </Card>
        </motion.div>

        {/* Total Study Days */}
        <motion.div variants={itemVariants}>
          <Card variant="glow">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 text-primary mb-2">
                <BookOpen className="w-5 h-5" />
                <span className="text-sm font-medium">Study Days</span>
              </div>
              <div className="text-3xl font-bold">{totalDaysStudied}</div>
              <div className="text-xs text-muted-foreground">total days logged</div>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Score Trend with Moving Average */}
        {scoreTrendData.length > 0 && (
          <motion.div variants={itemVariants}>
            <Card variant="elevated">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-primary" />
                  Score Trends
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={scoreTrendData} margin={{ top: 5, right: 10, left: -10, bottom: 5 }}>
                      <defs>
                        <linearGradient id="scoreGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={CHART_COLORS.primary} stopOpacity={0.3} />
                          <stop offset="95%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="date"
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={11}
                        tickLine={false}
                      />
                      <YAxis
                        domain={[0, 100]}
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number, name: string) => [
                          `${value}%`,
                          name === "score" ? "Score" : "Avg (3-test)"
                        ]}
                        labelFormatter={(label, payload) => 
                          payload?.[0]?.payload?.topic ? `${label} - ${payload[0].payload.topic}` : label
                        }
                      />
                      <Area
                        type="monotone"
                        dataKey="score"
                        stroke={CHART_COLORS.primary}
                        strokeWidth={2}
                        fill="url(#scoreGradient)"
                        dot={{ fill: CHART_COLORS.primary, r: 3 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="movingAvg"
                        stroke={CHART_COLORS.accent}
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        dot={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex items-center justify-center gap-6 mt-3 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: CHART_COLORS.primary }} />
                    <span className="text-muted-foreground">Score</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-3 h-0.5" style={{ backgroundColor: CHART_COLORS.accent, borderStyle: "dashed" }} />
                    <span className="text-muted-foreground">3-Test Moving Avg</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Topic Radar Chart */}
        {topicRadarData.length >= 3 && (
          <motion.div variants={itemVariants}>
            <Card variant="elevated">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="w-5 h-5 text-primary" />
                  Topic Performance
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={topicRadarData} margin={{ top: 20, right: 30, bottom: 20, left: 30 }}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis
                        dataKey="topic"
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={10}
                        tickLine={false}
                      />
                      <PolarRadiusAxis
                        domain={[0, 100]}
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={10}
                        tickFormatter={(v) => `${v}%`}
                      />
                      <Radar
                        name="Score"
                        dataKey="score"
                        stroke={CHART_COLORS.primary}
                        fill={CHART_COLORS.primary}
                        fillOpacity={0.3}
                        strokeWidth={2}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number, name: string, props: any) => [
                          `${value}% (${props.payload.tests} tests)`,
                          props.payload.fullTopic
                        ]}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>

      {/* Strengths & Weaknesses */}
      {(strengths.length > 0 || weaknesses.length > 0) && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Strengths */}
          <motion.div variants={itemVariants}>
            <Card variant="elevated" className="border-l-4 border-l-accent">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-accent">
                  <CheckCircle2 className="w-5 h-5" />
                  Your Strengths
                </CardTitle>
              </CardHeader>
              <CardContent>
                {strengths.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Keep practicing to identify your strengths!</p>
                ) : (
                  <div className="space-y-3">
                    {strengths.map((topic) => (
                      <div key={topic.fullTopic} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium truncate" title={topic.fullTopic}>
                            {topic.fullTopic}
                          </span>
                          <Badge variant="secondary" className="bg-accent/10 text-accent">
                            {topic.score}%
                          </Badge>
                        </div>
                        <Progress value={topic.score} className="h-2" />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Weaknesses */}
          <motion.div variants={itemVariants}>
            <Card variant="elevated" className="border-l-4 border-l-destructive">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="w-5 h-5" />
                  Needs Improvement
                </CardTitle>
              </CardHeader>
              <CardContent>
                {weaknesses.length === 0 ? (
                  <p className="text-muted-foreground text-sm">Great job! No weak topics identified yet.</p>
                ) : (
                  <div className="space-y-3">
                    {weaknesses.map((topic) => (
                      <div key={topic.fullTopic} className="space-y-1">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium truncate" title={topic.fullTopic}>
                            {topic.fullTopic}
                          </span>
                          <Badge variant="secondary" className="bg-destructive/10 text-destructive">
                            {topic.score}%
                          </Badge>
                        </div>
                        <Progress value={topic.score} className="h-2" />
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </div>
      )}

      {/* Charts Row 2 */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Study Time by Day */}
        {studyProgress.length > 0 && (
          <motion.div variants={itemVariants}>
            <Card variant="elevated">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary" />
                  Study Time by Day
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={studyByDayOfWeek} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                      <XAxis
                        dataKey="day"
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={11}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `${v}h`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number) => [`${value}h`, "Study Time"]}
                      />
                      <Bar dataKey="hours" fill={CHART_COLORS.primary} radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Difficulty Distribution */}
        {difficultyData.length > 0 && (
          <motion.div variants={itemVariants}>
            <Card variant="elevated">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PieChartIcon className="w-5 h-5 text-primary" />
                  Difficulty Breakdown
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={difficultyData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={60}
                        label={({ name, value }) => `${name}: ${value}`}
                        labelLine={false}
                      >
                        {difficultyData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number, name: string, props: any) => [
                          `${value} tests (${props.payload.score}% avg)`,
                          name
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="flex justify-center gap-4 mt-2 text-xs">
                  {difficultyData.map((d, i) => (
                    <div key={d.name} className="flex items-center gap-1">
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: PIE_COLORS[i % PIE_COLORS.length] }}
                      />
                      <span className="text-muted-foreground">{d.name}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {/* Weekly Hours Trend */}
        {weeklyHoursTrend.length > 0 && (
          <motion.div variants={itemVariants}>
            <Card variant="elevated">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-primary" />
                  Weekly Hours
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="h-48">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={weeklyHoursTrend} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
                      <defs>
                        <linearGradient id="hoursGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={CHART_COLORS.accent} stopOpacity={0.4} />
                          <stop offset="95%" stopColor={CHART_COLORS.accent} stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis
                        dataKey="week"
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={10}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="hsl(var(--muted-foreground))"
                        fontSize={11}
                        tickLine={false}
                        tickFormatter={(v) => `${v}h`}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(var(--card))",
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px",
                        }}
                        formatter={(value: number) => [`${value}h`, "Total Hours"]}
                      />
                      <Area
                        type="monotone"
                        dataKey="hours"
                        stroke={CHART_COLORS.accent}
                        strokeWidth={2}
                        fill="url(#hoursGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  );
}
