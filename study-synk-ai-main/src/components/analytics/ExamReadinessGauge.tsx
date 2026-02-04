import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Target, CheckCircle2, AlertTriangle, XCircle, Calendar, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { differenceInDays, parseISO } from "date-fns";

interface ExamReadinessGaugeProps {
  readiness: {
    score: number;
    factors: {
      name: string;
      score: number;
      weight: number;
      status: "good" | "warning" | "critical";
    }[];
  };
  studyPlans: any[];
}

export function ExamReadinessGauge({ readiness, studyPlans }: ExamReadinessGaugeProps) {
  const getReadinessLevel = (score: number) => {
    if (score >= 80) return { label: "Highly Ready", color: "text-accent", bg: "bg-accent/20" };
    if (score >= 60) return { label: "Moderately Ready", color: "text-primary", bg: "bg-primary/20" };
    if (score >= 40) return { label: "Needs Improvement", color: "text-warning", bg: "bg-warning/20" };
    return { label: "Not Ready", color: "text-destructive", bg: "bg-destructive/20" };
  };

  const level = getReadinessLevel(readiness.score);

  // Find closest exam date
  const upcomingExam = studyPlans
    .filter((p) => p.exam_date)
    .map((p) => ({
      subject: p.subject,
      date: p.exam_date,
      daysLeft: differenceInDays(parseISO(p.exam_date), new Date()),
    }))
    .filter((e) => e.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft)[0];

  const getStatusIcon = (status: string) => {
    if (status === "good") return <CheckCircle2 className="w-4 h-4 text-accent" />;
    if (status === "warning") return <AlertTriangle className="w-4 h-4 text-warning" />;
    return <XCircle className="w-4 h-4 text-destructive" />;
  };

  // Generate AI recommendations based on factors
  const getRecommendations = () => {
    const recs: string[] = [];
    readiness.factors.forEach((factor) => {
      if (factor.status === "critical") {
        if (factor.name === "Test Performance") {
          recs.push("Take more practice tests to improve your test-taking skills");
        } else if (factor.name === "Coding Mastery") {
          recs.push("Focus on advancing to higher mastery levels in coding topics");
        } else if (factor.name === "Study Consistency") {
          recs.push("Establish a daily study routine to maintain consistency");
        } else if (factor.name === "Topic Coverage") {
          recs.push("Expand your practice to cover more topics in your syllabus");
        } else if (factor.name === "Recent Activity") {
          recs.push("Increase your study frequency in the coming days");
        }
      } else if (factor.status === "warning") {
        if (factor.name === "Test Performance") {
          recs.push("Review incorrect answers and practice similar questions");
        } else if (factor.name === "Coding Mastery") {
          recs.push("Attempt more challenging coding problems");
        } else if (factor.name === "Study Consistency") {
          recs.push("Try to study more regularly throughout the week");
        }
      }
    });
    return recs.slice(0, 3);
  };

  const recommendations = getRecommendations();

  return (
    <div className="grid lg:grid-cols-2 gap-6">
      {/* Main Gauge */}
      <Card variant="glow">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Target className="w-5 h-5 text-primary" />
            Exam Readiness Score
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center">
          <div className="relative w-48 h-48 mb-6">
            {/* Background circle */}
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="96"
                cy="96"
                r="80"
                fill="none"
                stroke="hsl(var(--secondary))"
                strokeWidth="16"
              />
              {/* Progress arc */}
              <motion.circle
                cx="96"
                cy="96"
                r="80"
                fill="none"
                stroke="url(#gaugeGradient)"
                strokeWidth="16"
                strokeLinecap="round"
                strokeDasharray={`${readiness.score * 5.02} 502`}
                initial={{ strokeDasharray: "0 502" }}
                animate={{ strokeDasharray: `${readiness.score * 5.02} 502` }}
                transition={{ duration: 1.5, ease: "easeOut" }}
              />
              <defs>
                <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="hsl(var(--primary))" />
                  <stop offset="100%" stopColor="hsl(var(--accent))" />
                </linearGradient>
              </defs>
            </svg>
            {/* Center text */}
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <motion.span
                className="text-4xl font-bold"
                initial={{ opacity: 0, scale: 0.5 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.5 }}
              >
                {readiness.score}%
              </motion.span>
              <Badge className={cn("mt-2", level.bg, level.color)}>{level.label}</Badge>
            </div>
          </div>

          {/* Upcoming Exam */}
          {upcomingExam && (
            <div className="w-full p-4 rounded-lg bg-secondary/50 flex items-center gap-3">
              <Calendar className="w-5 h-5 text-primary" />
              <div>
                <p className="font-medium">{upcomingExam.subject}</p>
                <p className="text-sm text-muted-foreground">
                  {upcomingExam.daysLeft === 0
                    ? "Exam Today!"
                    : `${upcomingExam.daysLeft} days until exam`}
                </p>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Breakdown */}
      <div className="space-y-6">
        <Card variant="elevated">
          <CardHeader>
            <CardTitle className="text-base">Readiness Factors</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {readiness.factors.map((factor) => (
              <div key={factor.name}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(factor.status)}
                    <span className="text-sm font-medium">{factor.name}</span>
                  </div>
                  <span className="text-sm text-muted-foreground">
                    {Math.round(factor.score)}% ({factor.weight}% weight)
                  </span>
                </div>
                <Progress value={factor.score} className="h-2" />
              </div>
            ))}
          </CardContent>
        </Card>

        {/* AI Recommendations */}
        {recommendations.length > 0 && (
          <Card variant="elevated">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Sparkles className="w-5 h-5 text-primary" />
                AI Recommendations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {recommendations.map((rec, i) => (
                  <motion.li
                    key={i}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-start gap-3 p-3 rounded-lg bg-secondary/50"
                  >
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-xs font-medium text-primary">{i + 1}</span>
                    </div>
                    <p className="text-sm">{rec}</p>
                  </motion.li>
                ))}
              </ul>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
