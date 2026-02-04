import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { TrendingUp, TrendingDown, Target, Zap, Brain, Code2 } from "lucide-react";

interface CodingSkill {
  id: string;
  topic: string;
  language: string;
  difficulty: string;
  total_attempts: number;
  successful_attempts: number;
  average_score: number;
  best_score: number;
  mastery_level: string;
  last_practiced_at: string | null;
}

interface CodingSubmission {
  id: string;
  title: string;
  language: string;
  difficulty: string;
  score: number;
  passed: boolean;
  topics: string[] | null;
  created_at: string;
}

const MASTERY_COLORS: Record<string, string> = {
  beginner: "text-gray-400 bg-gray-400/20",
  learning: "text-blue-400 bg-blue-400/20",
  practicing: "text-yellow-400 bg-yellow-400/20",
  proficient: "text-green-400 bg-green-400/20",
  expert: "text-purple-400 bg-purple-400/20",
};

const MASTERY_PROGRESS: Record<string, number> = {
  beginner: 10,
  learning: 30,
  practicing: 50,
  proficient: 75,
  expert: 100,
};

export function SkillGraph() {
  const { user } = useAuth();

  const { data: skills = [], isLoading: skillsLoading } = useQuery({
    queryKey: ["coding-skills", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("coding_skills")
        .select("*")
        .eq("user_id", user.id)
        .order("average_score", { ascending: false });

      if (error) throw error;
      return data as CodingSkill[];
    },
    enabled: !!user,
  });

  const { data: submissions = [], isLoading: submissionsLoading } = useQuery({
    queryKey: ["recent-submissions-graph", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("coding_submissions")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: true })
        .limit(50);

      if (error) throw error;
      return data as CodingSubmission[];
    },
    enabled: !!user,
  });

  const isLoading = skillsLoading || submissionsLoading;

  // Aggregate skills by topic for radar chart
  const topicScores = skills.reduce((acc, skill) => {
    if (!acc[skill.topic]) {
      acc[skill.topic] = { total: 0, count: 0 };
    }
    acc[skill.topic].total += skill.average_score;
    acc[skill.topic].count += 1;
    return acc;
  }, {} as Record<string, { total: number; count: number }>);

  const radarData = Object.entries(topicScores)
    .map(([topic, { total, count }]) => ({
      topic,
      score: Math.round(total / count),
      fullMark: 100,
    }))
    .slice(0, 8); // Limit to 8 topics for readability

  // Progress over time data
  const progressData = submissions.slice(-20).map((sub, idx) => ({
    index: idx + 1,
    score: sub.score,
    passed: sub.passed ? 1 : 0,
  }));

  // Calculate stats
  const totalAttempts = skills.reduce((sum, s) => sum + s.total_attempts, 0);
  const avgScore = skills.length > 0 
    ? Math.round(skills.reduce((sum, s) => sum + Number(s.average_score), 0) / skills.length) 
    : 0;
  const passRate = submissions.length > 0 
    ? Math.round((submissions.filter(s => s.passed).length / submissions.length) * 100) 
    : 0;
  const topicsExplored = new Set(skills.map(s => s.topic)).size;

  // Identify strengths and weaknesses
  const sortedByScore = [...skills].sort((a, b) => Number(b.average_score) - Number(a.average_score));
  const strengths = sortedByScore.slice(0, 3);
  const weaknesses = sortedByScore.slice(-3).filter(s => s.total_attempts >= 2);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-2 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  if (skills.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center p-4">
        <Brain className="h-12 w-12 text-muted-foreground mb-4" />
        <h3 className="font-semibold text-lg mb-2">No Skills Data Yet</h3>
        <p className="text-muted-foreground text-sm">
          Complete some coding challenges to start tracking your skills!
        </p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="p-4 space-y-4">
        {/* Stats Overview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="bg-secondary/30">
            <CardContent className="p-3 text-center">
              <Zap className="h-5 w-5 mx-auto mb-1 text-yellow-400" />
              <div className="text-2xl font-bold">{totalAttempts}</div>
              <div className="text-xs text-muted-foreground">Total Attempts</div>
            </CardContent>
          </Card>
          <Card className="bg-secondary/30">
            <CardContent className="p-3 text-center">
              <Target className="h-5 w-5 mx-auto mb-1 text-blue-400" />
              <div className="text-2xl font-bold">{avgScore}%</div>
              <div className="text-xs text-muted-foreground">Avg Score</div>
            </CardContent>
          </Card>
          <Card className="bg-secondary/30">
            <CardContent className="p-3 text-center">
              <TrendingUp className="h-5 w-5 mx-auto mb-1 text-green-400" />
              <div className="text-2xl font-bold">{passRate}%</div>
              <div className="text-xs text-muted-foreground">Pass Rate</div>
            </CardContent>
          </Card>
          <Card className="bg-secondary/30">
            <CardContent className="p-3 text-center">
              <Code2 className="h-5 w-5 mx-auto mb-1 text-purple-400" />
              <div className="text-2xl font-bold">{topicsExplored}</div>
              <div className="text-xs text-muted-foreground">Topics</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="radar" className="w-full">
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="radar">Skills Radar</TabsTrigger>
            <TabsTrigger value="progress">Progress</TabsTrigger>
            <TabsTrigger value="topics">Topics</TabsTrigger>
          </TabsList>

          {/* Radar Chart */}
          <TabsContent value="radar" className="mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Topic Mastery</CardTitle>
              </CardHeader>
              <CardContent>
                {radarData.length >= 3 ? (
                  <ResponsiveContainer width="100%" height={250}>
                    <RadarChart data={radarData}>
                      <PolarGrid stroke="hsl(var(--border))" />
                      <PolarAngleAxis 
                        dataKey="topic" 
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                      />
                      <PolarRadiusAxis 
                        angle={30} 
                        domain={[0, 100]} 
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                      />
                      <Radar
                        name="Score"
                        dataKey="score"
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary))"
                        fillOpacity={0.4}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[250px] flex items-center justify-center text-muted-foreground text-sm">
                    Need at least 3 topics for radar chart
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Progress Chart */}
          <TabsContent value="progress" className="mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Score Trend (Last 20)</CardTitle>
              </CardHeader>
              <CardContent>
                {progressData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <AreaChart data={progressData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis 
                        dataKey="index" 
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                      />
                      <YAxis 
                        domain={[0, 100]} 
                        tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 10 }}
                      />
                      <Tooltip 
                        contentStyle={{ 
                          backgroundColor: "hsl(var(--card))", 
                          border: "1px solid hsl(var(--border))",
                          borderRadius: "8px"
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="score"
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary))"
                        fillOpacity={0.3}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[200px] flex items-center justify-center text-muted-foreground text-sm">
                    No submission data yet
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Topics Breakdown */}
          <TabsContent value="topics" className="mt-4 space-y-3">
            {/* Strengths */}
            {strengths.length > 0 && (
              <Card className="border-green-500/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-green-400" />
                    Strengths
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {strengths.map((skill) => (
                    <div key={skill.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{skill.topic}</span>
                        <Badge variant="outline" className="text-xs">
                          {skill.language}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <Progress value={Number(skill.average_score)} className="w-20 h-2" />
                        <span className="text-xs text-muted-foreground w-8">
                          {Math.round(Number(skill.average_score))}%
                        </span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* Weaknesses */}
            {weaknesses.length > 0 && (
              <Card className="border-red-500/30">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <TrendingDown className="h-4 w-4 text-red-400" />
                    Areas to Improve
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {weaknesses.map((skill) => (
                    <div key={skill.id} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">{skill.topic}</span>
                        <Badge variant="outline" className="text-xs">
                          {skill.language}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <Progress value={Number(skill.average_score)} className="w-20 h-2" />
                        <span className="text-xs text-muted-foreground w-8">
                          {Math.round(Number(skill.average_score))}%
                        </span>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* All Skills by Mastery */}
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">All Skills</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {skills.map((skill) => (
                  <div key={skill.id} className="flex items-center justify-between p-2 rounded-lg bg-secondary/30">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium">{skill.topic}</span>
                      <Badge variant="outline" className="text-xs">{skill.language}</Badge>
                      <Badge className={`text-xs ${MASTERY_COLORS[skill.mastery_level] || MASTERY_COLORS.beginner}`}>
                        {skill.mastery_level}
                      </Badge>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-medium">{Math.round(Number(skill.average_score))}%</div>
                      <div className="text-xs text-muted-foreground">
                        {skill.successful_attempts}/{skill.total_attempts} passed
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </ScrollArea>
  );
}
