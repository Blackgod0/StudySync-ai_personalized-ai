import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

interface UpdateSkillParams {
  topic: string;
  language: string;
  difficulty: string;
  score: number;
  passed: boolean;
}

export function useSkillTracker() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const updateSkill = useMutation({
    mutationFn: async ({ topic, language, difficulty, score, passed }: UpdateSkillParams) => {
      if (!user) throw new Error("User not authenticated");

      // Check if skill exists
      const { data: existing, error: fetchError } = await supabase
        .from("coding_skills")
        .select("*")
        .eq("user_id", user.id)
        .eq("topic", topic)
        .eq("language", language)
        .eq("difficulty", difficulty)
        .maybeSingle();

      if (fetchError) throw fetchError;

      if (existing) {
        // Update existing skill
        const newTotalAttempts = existing.total_attempts + 1;
        const newSuccessfulAttempts = existing.successful_attempts + (passed ? 1 : 0);
        const newAverageScore = ((Number(existing.average_score) * existing.total_attempts) + score) / newTotalAttempts;
        const newBestScore = Math.max(existing.best_score, score);

        // Calculate mastery level based on performance
        let masteryLevel = "beginner";
        if (newAverageScore >= 90 && newSuccessfulAttempts >= 5) {
          masteryLevel = "expert";
        } else if (newAverageScore >= 75 && newSuccessfulAttempts >= 3) {
          masteryLevel = "proficient";
        } else if (newAverageScore >= 60 && newSuccessfulAttempts >= 2) {
          masteryLevel = "practicing";
        } else if (newTotalAttempts >= 2) {
          masteryLevel = "learning";
        }

        const { error: updateError } = await supabase
          .from("coding_skills")
          .update({
            total_attempts: newTotalAttempts,
            successful_attempts: newSuccessfulAttempts,
            average_score: newAverageScore,
            best_score: newBestScore,
            mastery_level: masteryLevel,
            last_practiced_at: new Date().toISOString(),
          })
          .eq("id", existing.id);

        if (updateError) throw updateError;
      } else {
        // Create new skill entry
        const masteryLevel = passed && score >= 75 ? "learning" : "beginner";

        const { error: insertError } = await supabase
          .from("coding_skills")
          .insert({
            user_id: user.id,
            topic,
            language,
            difficulty,
            total_attempts: 1,
            successful_attempts: passed ? 1 : 0,
            average_score: score,
            best_score: score,
            mastery_level: masteryLevel,
            last_practiced_at: new Date().toISOString(),
          });

        if (insertError) throw insertError;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["coding-skills"] });
      queryClient.invalidateQueries({ queryKey: ["recent-submissions-graph"] });
    },
  });

  const trackSubmission = async (
    topics: string[],
    language: string,
    difficulty: string,
    score: number,
    passed: boolean
  ) => {
    // Update skill for each topic
    for (const topic of topics) {
      await updateSkill.mutateAsync({ topic, language, difficulty, score, passed });
    }
  };

  return { trackSubmission, isTracking: updateSkill.isPending };
}
