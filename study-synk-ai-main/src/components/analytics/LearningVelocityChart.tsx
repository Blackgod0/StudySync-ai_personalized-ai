import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TrendingUp, BarChart3, Code, Clock, BookOpen } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ReferenceDot,
} from "recharts";
import { format, subDays, parseISO, eachDayOfInterval } from "date-fns";
import { cn } from "@/lib/utils";

interface LearningVelocityChartProps {
  testResults: any[];
  codingSubmissions: any[];
  studyProgress: any[];
  daysBack: number;
  detailed?: boolean;
}

type MetricType = "all" | "tests" | "coding" | "study";

export function LearningVelocityChart({
  testResults,
  codingSubmissions,
  studyProgress,
  daysBack,
  detailed = false,
}: LearningVelocityChartProps) {
  const [activeMetric, setActiveMetric] = useState<MetricType>("all");
  // Generate date range
  const endDate = new Date();
  const startDate = subDays(endDate, daysBack);
  const dateRange = eachDayOfInterval({ start: startDate, end: endDate });

  // Aggregate data by date
  const chartData = dateRange.map((date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    const displayDate = format(date, "MMM dd");

    // Count activities for this date
    const testsCompleted = testResults.filter(
      (t) => format(parseISO(t.created_at), "yyyy-MM-dd") === dateStr
    ).length;

    const codingProblems = codingSubmissions.filter(
      (s) => format(parseISO(s.created_at), "yyyy-MM-dd") === dateStr
    ).length;

    const studyHours = studyProgress
      .filter((p) => p.date === dateStr)
      .reduce((sum, p) => sum + Number(p.hours_studied || 0), 0);

    // Calculate test accuracy for this date
    const dayTests = testResults.filter(
      (t) => format(parseISO(t.created_at), "yyyy-MM-dd") === dateStr
    );
    const dayAccuracy = dayTests.length > 0
      ? (dayTests.reduce((sum, t) => sum + t.correct_answers, 0) /
         dayTests.reduce((sum, t) => sum + t.total_questions, 0)) * 100
      : null;

    return {
      date: displayDate,
      Tests: testsCompleted,
      "Coding Problems": codingProblems,
      "Study Hours": studyHours,
      Accuracy: dayAccuracy,
    };
  });

  // For non-detailed view, aggregate by week
  const displayData = detailed
    ? chartData
    : chartData.reduce((acc, item, index) => {
        const weekIndex = Math.floor(index / 7);
        if (!acc[weekIndex]) {
          acc[weekIndex] = {
            date: item.date,
            Tests: 0,
            "Coding Problems": 0,
            "Study Hours": 0,
            _accuracySum: 0,
            _accuracyCount: 0,
          };
        }
        acc[weekIndex].Tests += item.Tests;
        acc[weekIndex]["Coding Problems"] += item["Coding Problems"];
        acc[weekIndex]["Study Hours"] += item["Study Hours"];
        if (item.Accuracy !== null) {
          acc[weekIndex]._accuracySum += item.Accuracy;
          acc[weekIndex]._accuracyCount++;
        }
        return acc;
      }, [] as any[])
      .map((week: any) => ({
        ...week,
        Accuracy: week._accuracyCount > 0 ? week._accuracySum / week._accuracyCount : null,
      }));

  // Find milestones in data
  const milestones = [];
  let firstTestIndex = displayData.findIndex(d => d.Tests > 0);
  if (firstTestIndex >= 0) {
    milestones.push({ index: firstTestIndex, label: "First test", dataKey: "Tests" });
  }
  
  // Find peak activity day
  const peakIndex = displayData.reduce((maxIdx, curr, idx, arr) => {
    const currTotal = curr.Tests + curr["Coding Problems"] + curr["Study Hours"];
    const maxTotal = arr[maxIdx].Tests + arr[maxIdx]["Coding Problems"] + arr[maxIdx]["Study Hours"];
    return currTotal > maxTotal ? idx : maxIdx;
  }, 0);
  if (displayData[peakIndex] && (displayData[peakIndex].Tests > 0 || displayData[peakIndex]["Coding Problems"] > 0)) {
    milestones.push({ index: peakIndex, label: "Peak activity", dataKey: "Tests" });
  }

  const metricButtons = [
    { key: "all" as MetricType, label: "All", icon: BarChart3 },
    { key: "tests" as MetricType, label: "Tests", icon: BookOpen },
    { key: "coding" as MetricType, label: "Coding", icon: Code },
    { key: "study" as MetricType, label: "Study", icon: Clock },
  ];

  const shouldShowMetric = (metric: string) => {
    if (activeMetric === "all") return true;
    if (activeMetric === "tests" && metric === "Tests") return true;
    if (activeMetric === "coding" && metric === "Coding Problems") return true;
    if (activeMetric === "study" && metric === "Study Hours") return true;
    return false;
  };

  return (
    <Card variant="elevated">
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-primary" />
            Learning Velocity
          </CardTitle>
          
          {/* Metric toggle buttons */}
          <div className="flex gap-1 bg-secondary/50 rounded-lg p-1">
            {metricButtons.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveMetric(key)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-all",
                  activeMetric === key
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                )}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeMetric}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
          >
            <ResponsiveContainer width="100%" height={detailed ? 400 : 300}>
              <AreaChart data={displayData}>
                <defs>
                  <linearGradient id="colorTests" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorCoding" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorStudy" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="hsl(142, 76%, 36%)" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="hsl(142, 76%, 36%)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" opacity={0.5} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "hsl(var(--border))" }}
                />
                <YAxis
                  tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "hsl(var(--border))" }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "hsl(var(--background))",
                    border: "1px solid hsl(var(--border))",
                    borderRadius: "8px",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.15)",
                  }}
                  labelStyle={{ fontWeight: 600, marginBottom: 4 }}
                />
                {(activeMetric === "all" || activeMetric !== "coding") && <Legend />}
                
                {shouldShowMetric("Tests") && (
                  <Area
                    type="monotone"
                    dataKey="Tests"
                    stroke="hsl(var(--primary))"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorTests)"
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2 }}
                  />
                )}
                {shouldShowMetric("Coding Problems") && (
                  <Area
                    type="monotone"
                    dataKey="Coding Problems"
                    stroke="hsl(var(--accent))"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorCoding)"
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2 }}
                  />
                )}
                {shouldShowMetric("Study Hours") && (
                  <Area
                    type="monotone"
                    dataKey="Study Hours"
                    stroke="hsl(142, 76%, 36%)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorStudy)"
                    dot={false}
                    activeDot={{ r: 4, strokeWidth: 2 }}
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </motion.div>
        </AnimatePresence>
        
        {/* Milestones legend */}
        {milestones.length > 0 && activeMetric === "all" && (
          <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-border">
            <span className="text-xs text-muted-foreground">Milestones:</span>
            {milestones.map((m, i) => (
              <Badge key={i} variant="outline" className="text-xs">
                📍 {m.label}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
