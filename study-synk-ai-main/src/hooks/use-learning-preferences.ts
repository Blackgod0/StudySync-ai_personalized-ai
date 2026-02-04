import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export type LearningStyle = "visual" | "textual" | "mixed";
export type SkillLevel = "beginner" | "intermediate" | "advanced";

export interface LearningPreferences {
  learningStyle: LearningStyle;
  skillLevel: SkillLevel;
  hasCompletedQuiz: boolean;
}

const DEFAULT_PREFERENCES: LearningPreferences = {
  learningStyle: "mixed",
  skillLevel: "intermediate",
  hasCompletedQuiz: false,
};

export function useLearningPreferences() {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState<LearningPreferences>(DEFAULT_PREFERENCES);
  const [isLoading, setIsLoading] = useState(true);

  // Load preferences from profile on mount
  useEffect(() => {
    if (user) {
      loadPreferences();
    } else {
      setIsLoading(false);
    }
  }, [user]);

  const loadPreferences = async () => {
    if (!user) return;

    try {
      // Check localStorage first for quick response
      const localPrefs = localStorage.getItem(`learning_prefs_${user.id}`);
      if (localPrefs) {
        setPreferences(JSON.parse(localPrefs));
      }

      // Fetch from database
      const { data: profile } = await supabase
        .from("profiles")
        .select("learning_style")
        .eq("user_id", user.id)
        .single();

      if (profile?.learning_style) {
        // Parse learning style from profile (stored as "visual", "textual", or "mixed")
        const style = profile.learning_style as LearningStyle;
        const prefs: LearningPreferences = {
          learningStyle: style,
          skillLevel: localPrefs ? JSON.parse(localPrefs).skillLevel : "intermediate",
          hasCompletedQuiz: true,
        };
        setPreferences(prefs);
        localStorage.setItem(`learning_prefs_${user.id}`, JSON.stringify(prefs));
      }
    } catch (error) {
      console.error("Error loading learning preferences:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const savePreferences = useCallback(
    async (newPrefs: Partial<LearningPreferences>) => {
      if (!user) return;

      const updated = { ...preferences, ...newPrefs, hasCompletedQuiz: true };
      setPreferences(updated);
      localStorage.setItem(`learning_prefs_${user.id}`, JSON.stringify(updated));

      try {
        // Save learning style to profile
        await supabase
          .from("profiles")
          .update({ learning_style: updated.learningStyle })
          .eq("user_id", user.id);
      } catch (error) {
        console.error("Error saving learning preferences:", error);
      }
    },
    [user, preferences]
  );

  const resetPreferences = useCallback(() => {
    if (!user) return;

    localStorage.removeItem(`learning_prefs_${user.id}`);
    setPreferences(DEFAULT_PREFERENCES);
  }, [user]);

  return {
    preferences,
    isLoading,
    savePreferences,
    resetPreferences,
    hasCompletedQuiz: preferences.hasCompletedQuiz,
  };
}
