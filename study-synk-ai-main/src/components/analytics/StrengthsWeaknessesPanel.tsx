import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { ThumbsUp, ThumbsDown, TrendingUp, TrendingDown, Sparkles, ArrowRight, Zap, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { useNavigate } from "react-router-dom";

interface StrengthsWeaknessesPanelProps {
  codingSkills: any[];
  testResults: any[];
}

export function StrengthsWeaknessesPanel({
  codingSkills,
  testResults,
}: StrengthsWeaknessesPanelProps) {
  const navigate = useNavigate();
  // Calculate topic performance
  const topicPerformance: Record<string, { score: number; attempts: number; source: string }> = {};

  // From coding skills
  codingSkills.forEach((skill) => {
    const masteryScores: Record<string, number> = {
      expert: 95,
      proficient: 80,
      practicing: 65,
      learning: 45,
      beginner: 25,
    };
    if (!topicPerformance[skill.topic]) {
      topicPerformance[skill.topic] = { score: 0, attempts: 0, source: "coding" };
    }
    topicPerformance[skill.topic].score = Math.max(
      topicPerformance[skill.topic].score,
      masteryScores[skill.mastery_level] || 25
    );
    topicPerformance[skill.topic].attempts += skill.total_attempts;
  });

  // From test results
  const testTopics: Record<string, { correct: number; total: number }> = {};
  testResults.forEach((result) => {
    if (!testTopics[result.topic]) {
      testTopics[result.topic] = { correct: 0, total: 0 };
    }
    testTopics[result.topic].correct += result.correct_answers;
    testTopics[result.topic].total += result.total_questions;
  });

  Object.entries(testTopics).forEach(([topic, data]) => {
    const testScore = data.total > 0 ? (data.correct / data.total) * 100 : 0;
    if (!topicPerformance[topic]) {
      topicPerformance[topic] = { score: testScore, attempts: 1, source: "test" };
    } else {
      // Average with coding score
      topicPerformance[topic].score = (topicPerformance[topic].score + testScore) / 2;
    }
  });

  // Sort and categorize
  const sortedTopics = Object.entries(topicPerformance)
    .map(([topic, data]) => ({ topic, ...data }))
    .sort((a, b) => b.score - a.score);

  const strengths = sortedTopics.filter((t) => t.score >= 70).slice(0, 5);
  const weaknesses = sortedTopics.filter((t) => t.score < 60).slice(-5).reverse();

  if (sortedTopics.length === 0) {
    return (
      <Card variant="elevated">
        <CardHeader>
          <CardTitle>Strengths & Weaknesses</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center h-32 text-muted-foreground">
          Complete more activities to see your strengths and weaknesses
        </CardContent>
      </Card>
    );
  }

  // Generate actionable CTAs for weak topics
  const getWeakTopicCTA = (topic: { topic: string; score: number }) => {
    if (topic.score < 30) {
      return `Review fundamentals of ${topic.topic}`;
    } else if (topic.score < 50) {
      return `Practice 3 medium-level ${topic.topic} problems`;
    }
    return `Take a quick ${topic.topic} test`;
  };

  return (
    <div className="grid md:grid-cols-2 gap-6">
      {/* Strengths */}
      <Card variant="elevated" className="overflow-hidden">
        <CardHeader className="bg-gradient-to-r from-accent/10 to-transparent">
          <CardTitle className="flex items-center gap-2 text-base">
            <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center">
              <ThumbsUp className="w-4 h-4 text-accent" />
            </div>
            Strengths
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-4">
          {strengths.length > 0 ? (
            <>
              {strengths.map((topic, i) => (
                <motion.div
                  key={topic.topic}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="p-3 rounded-lg bg-accent/5 border border-accent/20"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Zap className="w-4 h-4 text-accent" />
                      <span className="font-medium text-sm truncate max-w-[140px]">
                        {topic.topic}
                      </span>
                    </div>
                    <Badge className="bg-accent/20 text-accent border-accent/30 text-xs">
                      {Math.round(topic.score)}%
                    </Badge>
                  </div>
                  <Progress value={topic.score} className="h-1.5 [&>div]:bg-gradient-to-r [&>div]:from-primary [&>div]:to-accent" />
                  {topic.score >= 85 && (
                    <p className="text-xs text-accent mt-2 flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      Keep challenging yourself with harder problems!
                    </p>
                  )}
                </motion.div>
              ))}
              <p className="text-xs text-muted-foreground text-center pt-2">
                🎉 You've mastered {strengths.length} topic{strengths.length > 1 ? "s" : ""}!
              </p>
            </>
          ) : (
            <div className="text-center py-6">
              <Target className="w-8 h-8 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">
                Keep practicing to develop your strengths!
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Weaknesses */}
      <Card variant="elevated" className="overflow-hidden">
        <CardHeader className="bg-gradient-to-r from-orange-500/10 to-transparent">
          <CardTitle className="flex items-center gap-2 text-base">
            <div className="w-8 h-8 rounded-full bg-orange-500/20 flex items-center justify-center">
              <ThumbsDown className="w-4 h-4 text-orange-400" />
            </div>
            Areas to Improve
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 pt-4">
          {weaknesses.length > 0 ? (
            <>
              {weaknesses.map((topic, i) => (
                <motion.div
                  key={topic.topic}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="p-3 rounded-lg bg-orange-500/5 border border-orange-500/20"
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      {topic.score < 40 && (
                        <TrendingDown className="w-4 h-4 text-orange-400" />
                      )}
                      <span className="font-medium text-sm truncate max-w-[140px]">
                        {topic.topic}
                      </span>
                    </div>
                    <Badge className="bg-orange-500/20 text-orange-400 border-orange-500/30 text-xs">
                      {Math.round(topic.score)}%
                    </Badge>
                  </div>
                  <Progress 
                    value={topic.score} 
                    className="h-1.5 [&>div]:bg-gradient-to-r [&>div]:from-orange-500 [&>div]:to-orange-400" 
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate("/coding")}
                    className="w-full mt-2 h-8 text-xs text-orange-400 hover:text-orange-300 hover:bg-orange-500/10"
                  >
                    {getWeakTopicCTA(topic)}
                    <ArrowRight className="w-3 h-3 ml-1" />
                  </Button>
                </motion.div>
              ))}
            </>
          ) : (
            <div className="text-center py-6">
              <Sparkles className="w-8 h-8 text-accent mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">
                Great job! No significant weak areas detected.
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
