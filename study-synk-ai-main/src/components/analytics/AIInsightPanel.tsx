import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Sparkles, TrendingUp, TrendingDown, Target, Zap, Clock, Brain } from "lucide-react";
import { cn } from "@/lib/utils";

interface AIInsightPanelProps {
  metrics: {
    overallAccuracy: number;
    accuracyTrend: number;
    codingPassRate: number;
    totalStudyHours: number;
    learningVelocity: number;
    examReadiness: { score: number };
    totalTests: number;
    totalCodingProblems: number;
  };
  studyProgress: any[];
  codingSkills: any[];
  timeRange: string;
}

export function AIInsightPanel({ metrics, studyProgress, codingSkills, timeRange }: AIInsightPanelProps) {
  // Generate AI insights based on metrics
  const generateInsights = () => {
    const insights: { icon: React.ReactNode; text: string; type: "success" | "warning" | "info" }[] = [];
    
    // Test accuracy insight
    if (metrics.accuracyTrend > 5) {
      insights.push({
        icon: <TrendingUp className="w-4 h-4" />,
        text: `Your test accuracy improved by ${metrics.accuracyTrend.toFixed(0)}% — great momentum!`,
        type: "success"
      });
    } else if (metrics.accuracyTrend < -5) {
      insights.push({
        icon: <TrendingDown className="w-4 h-4" />,
        text: "Test accuracy has dropped. Consider reviewing your weak topics before more tests.",
        type: "warning"
      });
    }
    
    // Coding consistency
    if (metrics.totalCodingProblems < 3 && metrics.totalTests > 5) {
      insights.push({
        icon: <Zap className="w-4 h-4" />,
        text: "Your coding practice is low compared to tests. Balance with daily coding problems.",
        type: "warning"
      });
    } else if (metrics.codingPassRate >= 80) {
      insights.push({
        icon: <Target className="w-4 h-4" />,
        text: `${metrics.codingPassRate.toFixed(0)}% coding pass rate — you're nailing the challenges!`,
        type: "success"
      });
    }
    
    // Study consistency
    const studyDays = new Set(studyProgress.map(p => p.date)).size;
    const expectedDays = timeRange === "7d" ? 5 : timeRange === "30d" ? 20 : 60;
    if (studyDays < expectedDays * 0.5) {
      insights.push({
        icon: <Clock className="w-4 h-4" />,
        text: "Study consistency needs attention. Try establishing a daily routine.",
        type: "warning"
      });
    } else if (studyDays >= expectedDays * 0.8) {
      insights.push({
        icon: <Clock className="w-4 h-4" />,
        text: "Excellent study consistency! You're building strong habits.",
        type: "success"
      });
    }
    
    // Mastery progression
    const advancedSkills = codingSkills.filter(s => 
      s.mastery_level === "expert" || s.mastery_level === "proficient"
    ).length;
    if (advancedSkills > 0 && codingSkills.length > 0) {
      const percentage = (advancedSkills / codingSkills.length) * 100;
      if (percentage >= 50) {
        insights.push({
          icon: <Brain className="w-4 h-4" />,
          text: `${percentage.toFixed(0)}% of topics at advanced level — impressive mastery!`,
          type: "success"
        });
      }
    }
    
    // Default insight if none generated
    if (insights.length === 0) {
      insights.push({
        icon: <Sparkles className="w-4 h-4" />,
        text: "Keep practicing to unlock personalized AI insights about your learning patterns.",
        type: "info"
      });
    }
    
    return insights;
  };

  const insights = generateInsights();
  const primaryInsight = insights[0];
  
  // Generate main summary message
  const getSummaryMessage = () => {
    if (metrics.examReadiness.score >= 70 && metrics.accuracyTrend >= 0) {
      return "You're on track! Maintain your momentum with consistent daily practice.";
    } else if (metrics.accuracyTrend > 5) {
      return "Your test accuracy is improving. Keep up the great work and focus on maintaining consistency.";
    } else if (metrics.codingPassRate < 50 && metrics.totalCodingProblems >= 3) {
      return "Focus on mastering fundamentals before tackling harder problems. Practice makes perfect!";
    } else if (metrics.totalStudyHours < 5 && timeRange === "30d") {
      return "Increase your study time to improve results. Aim for at least 30 minutes daily.";
    }
    return `Insights based on your last ${timeRange === "7d" ? "7 days" : timeRange === "30d" ? "30 days" : "90 days"} of activity.`;
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <Card className="bg-gradient-to-r from-primary/10 via-accent/10 to-primary/10 border-primary/20">
        <CardContent className="py-4 px-6">
          <div className="flex items-start gap-4">
           
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-semibold text-sm">AI Insight</h3>
                <Badge variant="secondary" className="text-xs bg-primary/10 text-primary">
                  Live Analysis
                </Badge>
              </div>
              <AnimatePresence mode="wait">
                <motion.p
                  key={timeRange}
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  className="text-sm text-muted-foreground"
                >
                  {getSummaryMessage()}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
          
          {/* Quick insights pills */}
          <div className="flex flex-wrap gap-2 mt-4">
            <AnimatePresence>
              {insights.slice(0, 3).map((insight, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: i * 0.1 }}
                  className={cn(
                    "flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium",
                    insight.type === "success" && "bg-accent/20 text-accent",
                    insight.type === "warning" && "bg-orange-500/20 text-orange-400",
                    insight.type === "info" && "bg-primary/20 text-primary"
                  )}
                >
                  {insight.icon}
                  <span className="truncate max-w-[250px]">{insight.text}</span>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
