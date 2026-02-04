import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Brain, Sparkles, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

interface MasteryProgressChartProps {
  codingSkills: any[];
  testResults: any[];
}

export function MasteryProgressChart({ codingSkills, testResults }: MasteryProgressChartProps) {
  // Calculate mastery scores by topic
  const topicScores: Record<string, { coding: number; test: number }> = {};

  // Process coding skills
  codingSkills.forEach((skill) => {
    const masteryValues: Record<string, number> = {
      expert: 100,
      proficient: 80,
      practicing: 60,
      learning: 40,
      beginner: 20,
    };
    if (!topicScores[skill.topic]) {
      topicScores[skill.topic] = { coding: 0, test: 0 };
    }
    topicScores[skill.topic].coding = Math.max(
      topicScores[skill.topic].coding,
      masteryValues[skill.mastery_level] || 20
    );
  });

  // Process test results
  const testTopicPerformance: Record<string, { correct: number; total: number }> = {};
  testResults.forEach((result) => {
    if (!testTopicPerformance[result.topic]) {
      testTopicPerformance[result.topic] = { correct: 0, total: 0 };
    }
    testTopicPerformance[result.topic].correct += result.correct_answers;
    testTopicPerformance[result.topic].total += result.total_questions;
  });

  Object.entries(testTopicPerformance).forEach(([topic, data]) => {
    if (!topicScores[topic]) {
      topicScores[topic] = { coding: 0, test: 0 };
    }
    topicScores[topic].test = data.total > 0 ? (data.correct / data.total) * 100 : 0;
  });

  // Convert to chart data (limit to top 8 topics)
  const chartData = Object.entries(topicScores)
    .sort((a, b) => (b[1].coding + b[1].test) - (a[1].coding + a[1].test))
    .slice(0, 8)
    .map(([topic, scores]) => ({
      topic,
      shortTopic: topic.length > 15 ? topic.slice(0, 12) + "..." : topic,
      coding: Math.round(scores.coding),
      test: Math.round(scores.test),
      combined: Math.round((scores.coding + scores.test) / 2),
    }));

  // Find strongest topic
  const strongestTopic = chartData.length > 0 
    ? chartData.reduce((max, curr) => curr.combined > max.combined ? curr : max, chartData[0])
    : null;

  if (chartData.length === 0) {
    return (
      <Card variant="elevated">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-primary" />
            Mastery Progress
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col items-center justify-center h-64 text-muted-foreground">
          <Brain className="w-12 h-12 mb-3 opacity-50" />
          <p>Complete tests and coding challenges to see your mastery progress</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card variant="elevated">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-primary" />
            Mastery Progress
          </CardTitle>
          {strongestTopic && (
            <Badge variant="secondary" className="flex items-center gap-1 text-xs">
              <Sparkles className="w-3 h-3 text-accent" />
              Strongest: {strongestTopic.shortTopic}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {chartData.map((topic, index) => (
          <motion.div
            key={topic.topic}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.05 }}
            className="space-y-2"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                {topic.combined >= 80 && <TrendingUp className="w-4 h-4 text-accent flex-shrink-0" />}
                <span className="font-medium text-sm truncate">{topic.topic}</span>
              </div>
              <span className="text-sm text-muted-foreground flex-shrink-0 ml-2">
                {topic.combined}%
              </span>
            </div>
            
            {/* Combined progress bar with gradient */}
            <div className="relative h-3 bg-secondary rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${topic.combined}%` }}
                transition={{ duration: 0.8, delay: index * 0.05 }}
                className={cn(
                  "absolute inset-y-0 left-0 rounded-full",
                  "bg-gradient-to-r from-primary via-primary to-accent"
                )}
              />
            </div>
            
            {/* Coding vs Test breakdown */}
            <div className="flex gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-primary" />
                Coding: {topic.coding}%
              </span>
              <span className="flex items-center gap-1">
                <div className="w-2 h-2 rounded-full bg-accent" />
                Tests: {topic.test}%
              </span>
            </div>
          </motion.div>
        ))}
        
        {/* Legend */}
        <div className="pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground text-center">
            Progress shows combined coding mastery and test performance
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
