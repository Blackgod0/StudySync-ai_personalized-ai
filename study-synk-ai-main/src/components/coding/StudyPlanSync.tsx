import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import {
  BookOpen,
  Calendar,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

interface WeakTopic {
  topic: string;
  language: string;
  score: number;
  scheduled?: boolean;
}

export function StudyPlanSync() {
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  // Fetch weak skills
  const { data: weakSkills = [], isLoading } = useQuery({
    queryKey: ["weak-coding-skills", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("coding_skills")
        .select("*")
        .eq("user_id", user.id)
        .lt("average_score", 70)
        .gte("total_attempts", 2)
        .order("average_score", { ascending: true })
        .limit(5);

      if (error) throw error;
      return data.map(s => ({
        topic: s.topic,
        language: s.language,
        score: Math.round(Number(s.average_score)),
      })) as WeakTopic[];
    },
    enabled: !!user,
  });

  // Check if user has active study plan
  const { data: hasActivePlan } = useQuery({
    queryKey: ["has-active-study-plan", user?.id],
    queryFn: async () => {
      if (!user) return false;
      const { data } = await supabase
        .from("study_plans")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();
      return !!data;
    },
    enabled: !!user,
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.functions.invoke("sync-coding-to-study-plan", {
        body: { weaknessThreshold: 70 },
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);
      return data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["study-schedules"] });
      queryClient.invalidateQueries({ queryKey: ["weak-coding-skills"] });
      
      if (data.schedulesCreated > 0) {
        toast({
          title: "Study Plan Updated!",
          description: `Added ${data.schedulesCreated} coding revision sessions to your study plan.`,
        });
      } else {
        toast({
          title: "Already Synced",
          description: data.message || "Your weak topics are already scheduled.",
        });
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Sync Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <Card className="border-dashed">
        <CardContent className="p-4 flex items-center justify-center">
          <RefreshCw className="h-4 w-4 animate-spin mr-2" />
          <span className="text-sm text-muted-foreground">Analyzing performance...</span>
        </CardContent>
      </Card>
    );
  }

  if (weakSkills.length === 0) {
    return (
      <Card className="border-green-500/30 bg-green-500/5">
        <CardContent className="p-4">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-5 w-5 text-green-500" />
            <div>
              <p className="font-medium text-sm">Great Performance!</p>
              <p className="text-xs text-muted-foreground">
                No weak topics detected. Keep up the good work!
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-amber-500/30 bg-amber-500/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          Topics Need Revision
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Weak Topics List */}
        <div className="space-y-2">
          {weakSkills.slice(0, 3).map((skill, idx) => (
            <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-background/50">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{skill.topic}</span>
                <Badge variant="outline" className="text-xs">{skill.language}</Badge>
              </div>
              <div className="flex items-center gap-2">
                <Progress value={skill.score} className="w-16 h-1.5" />
                <span className="text-xs text-muted-foreground w-8">{skill.score}%</span>
              </div>
            </div>
          ))}
          {weakSkills.length > 3 && (
            <p className="text-xs text-muted-foreground text-center">
              +{weakSkills.length - 3} more topics
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          {hasActivePlan ? (
            <Button
              size="sm"
              className="flex-1"
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
            >
              {syncMutation.isPending ? (
                <>
                  <RefreshCw className="h-4 w-4 mr-1 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4 mr-1" />
                  Add to Study Plan
                </>
              )}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              className="flex-1"
              onClick={() => navigate("/study-plan")}
            >
              <BookOpen className="h-4 w-4 mr-1" />
              Create Study Plan First
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => navigate("/study-plan")}
          >
            <Calendar className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
