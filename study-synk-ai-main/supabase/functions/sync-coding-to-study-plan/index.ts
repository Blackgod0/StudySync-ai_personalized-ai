import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface CodingSkill {
  id: string;
  topic: string;
  language: string;
  difficulty: string;
  average_score: number;
  total_attempts: number;
  successful_attempts: number;
  mastery_level: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing authorization header" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    // Get current user
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (userError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { studyPlanId, weaknessThreshold = 70 } = await req.json();

    // Fetch weak coding skills (score below threshold with at least 2 attempts)
    const { data: weakSkills, error: skillsError } = await supabase
      .from("coding_skills")
      .select("*")
      .eq("user_id", user.id)
      .lt("average_score", weaknessThreshold)
      .gte("total_attempts", 2)
      .order("average_score", { ascending: true });

    if (skillsError) {
      console.error("Error fetching skills:", skillsError);
      throw skillsError;
    }

    if (!weakSkills || weakSkills.length === 0) {
      return new Response(
        JSON.stringify({ 
          message: "No weak coding topics found", 
          schedulesCreated: 0,
          weakTopics: [] 
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get active study plan if not provided
    let targetPlanId = studyPlanId;
    if (!targetPlanId) {
      const { data: activePlan } = await supabase
        .from("study_plans")
        .select("id")
        .eq("user_id", user.id)
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      targetPlanId = activePlan?.id;
    }

    if (!targetPlanId) {
      return new Response(
        JSON.stringify({ 
          error: "No active study plan found. Please create a study plan first.",
          weakTopics: weakSkills.map((s: CodingSkill) => ({
            topic: s.topic,
            language: s.language,
            score: Math.round(s.average_score),
          }))
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Get existing coding revision schedules to avoid duplicates
    const { data: existingSchedules } = await supabase
      .from("study_schedules")
      .select("topic")
      .eq("study_plan_id", targetPlanId)
      .eq("segment_type", "coding_revision")
      .eq("is_completed", false);

    const existingTopics = new Set(existingSchedules?.map(s => s.topic) || []);

    // Create revision schedules for weak topics
    const schedulesToCreate = [];
    const today = new Date();
    let dayOffset = 1;

    for (const skill of weakSkills as CodingSkill[]) {
      const topicKey = `${skill.topic} (${skill.language})`;
      
      // Skip if already scheduled
      if (existingTopics.has(topicKey)) {
        continue;
      }

      // Calculate priority based on weakness severity
      const priorityWeight = skill.average_score < 40 ? 3 : skill.average_score < 60 ? 2 : 1;
      
      // Determine duration based on difficulty and weakness
      const baseDuration = skill.difficulty === "hard" ? 60 : skill.difficulty === "medium" ? 45 : 30;
      const durationMinutes = Math.round(baseDuration * (1 + (100 - skill.average_score) / 100));

      const scheduleDate = new Date(today);
      scheduleDate.setDate(today.getDate() + dayOffset);

      schedulesToCreate.push({
        user_id: user.id,
        study_plan_id: targetPlanId,
        topic: topicKey,
        description: `Practice ${skill.topic} problems in ${skill.language}. Current score: ${Math.round(skill.average_score)}%. Focus on ${skill.difficulty} level challenges to improve your understanding.`,
        day_number: dayOffset,
        day_date: scheduleDate.toISOString().split("T")[0],
        duration_minutes: durationMinutes,
        segment_type: "coding_revision",
        priority_weight: priorityWeight,
        is_completed: false,
        resource_links: JSON.stringify([
          { title: "Practice Now", url: "/coding-practice", type: "internal" }
        ]),
      });

      dayOffset++;
    }

    if (schedulesToCreate.length === 0) {
      return new Response(
        JSON.stringify({ 
          message: "All weak topics already scheduled for revision",
          schedulesCreated: 0,
          weakTopics: weakSkills.map((s: CodingSkill) => ({
            topic: s.topic,
            language: s.language,
            score: Math.round(s.average_score),
          }))
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Insert schedules
    const { data: createdSchedules, error: insertError } = await supabase
      .from("study_schedules")
      .insert(schedulesToCreate)
      .select();

    if (insertError) {
      console.error("Error creating schedules:", insertError);
      throw insertError;
    }

    return new Response(
      JSON.stringify({
        message: `Created ${createdSchedules?.length || 0} revision sessions for weak coding topics`,
        schedulesCreated: createdSchedules?.length || 0,
        weakTopics: weakSkills.map((s: CodingSkill) => ({
          topic: s.topic,
          language: s.language,
          score: Math.round(s.average_score),
          scheduled: !existingTopics.has(`${s.topic} (${s.language})`),
        })),
        schedules: createdSchedules,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error syncing coding to study plan:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to sync" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
