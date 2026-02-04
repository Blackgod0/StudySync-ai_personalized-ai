import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AnalyzeRequest {
  studyPlanId: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      {
        global: {
          headers: { Authorization: req.headers.get("Authorization")! },
        },
      }
    );

    const { data: { user }, error: userError } = await supabaseClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body: AnalyzeRequest = await req.json();
    const { studyPlanId } = body;

    // Fetch study plan details
    const { data: studyPlan, error: planError } = await supabaseClient
      .from("study_plans")
      .select("*")
      .eq("id", studyPlanId)
      .eq("user_id", user.id)
      .single();

    if (planError || !studyPlan) {
      return new Response(JSON.stringify({ error: "Study plan not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch test results for this subject (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const { data: testResults, error: testError } = await supabaseClient
      .from("test_results")
      .select("*")
      .eq("user_id", user.id)
      .gte("created_at", thirtyDaysAgo.toISOString())
      .order("created_at", { ascending: false });

    if (testError) {
      console.error("Error fetching test results:", testError);
      throw new Error("Failed to fetch test results");
    }

    // Fetch current schedules
    const { data: schedules, error: scheduleError } = await supabaseClient
      .from("study_schedules")
      .select("*")
      .eq("study_plan_id", studyPlanId)
      .order("day_number", { ascending: true });

    if (scheduleError) {
      console.error("Error fetching schedules:", scheduleError);
      throw new Error("Failed to fetch schedules");
    }

    // Analyze performance and generate suggestions using AI
    const suggestions: Array<{
      suggestion_type: string;
      reason: string;
      details: Record<string, unknown>;
    }> = [];

    // Group test results by topic
    const topicScores: Record<string, { total: number; count: number; scores: number[] }> = {};
    
    for (const result of testResults || []) {
      const topic = result.topic.toLowerCase();
      const score = (result.correct_answers / result.total_questions) * 100;
      
      if (!topicScores[topic]) {
        topicScores[topic] = { total: 0, count: 0, scores: [] };
      }
      topicScores[topic].total += score;
      topicScores[topic].count++;
      topicScores[topic].scores.push(score);
    }

    // Identify weak topics (average score < 70%)
    const weakTopics: Array<{ topic: string; avgScore: number; testCount: number }> = [];
    for (const [topic, data] of Object.entries(topicScores)) {
      const avgScore = data.total / data.count;
      if (avgScore < 70) {
        weakTopics.push({ topic, avgScore: Math.round(avgScore), testCount: data.count });
      }
    }

    // Generate suggestions for weak topics
    for (const weak of weakTopics) {
      const sessionsToAdd = weak.avgScore < 50 ? 3 : weak.avgScore < 60 ? 2 : 1;
      suggestions.push({
        suggestion_type: "add_practice",
        reason: `You scored ${weak.avgScore}% on ${weak.topic} (${weak.testCount} test${weak.testCount > 1 ? 's' : ''}). Adding more practice sessions can help reinforce this topic.`,
        details: {
          topic: weak.topic,
          avgScore: weak.avgScore,
          recommendedSessions: sessionsToAdd,
          segmentType: "practice",
        },
      });
    }

    // Check for topics with declining performance
    for (const [topic, data] of Object.entries(topicScores)) {
      if (data.scores.length >= 2) {
        const recentScores = data.scores.slice(0, 3);
        const olderScores = data.scores.slice(3);
        
        if (olderScores.length > 0) {
          const recentAvg = recentScores.reduce((a, b) => a + b, 0) / recentScores.length;
          const olderAvg = olderScores.reduce((a, b) => a + b, 0) / olderScores.length;
          
          if (recentAvg < olderAvg - 10) {
            suggestions.push({
              suggestion_type: "add_revision",
              reason: `Your ${topic} scores have dropped by ${Math.round(olderAvg - recentAvg)}% recently. A revision session could help recover your understanding.`,
              details: {
                topic,
                recentAvg: Math.round(recentAvg),
                previousAvg: Math.round(olderAvg),
                dropPercent: Math.round(olderAvg - recentAvg),
              },
            });
          }
        }
      }
    }

    // Check completion rate
    const completedDays = schedules?.filter(s => s.is_completed).length || 0;
    const totalDays = schedules?.length || 0;
    const completionRate = totalDays > 0 ? (completedDays / totalDays) * 100 : 0;

    if (completionRate < 50 && totalDays >= 3) {
      suggestions.push({
        suggestion_type: "reduce_intensity",
        reason: `You've completed only ${Math.round(completionRate)}% of your scheduled sessions. Consider reducing daily study time to build a more sustainable habit.`,
        details: {
          completedDays,
          totalDays,
          completionRate: Math.round(completionRate),
          recommendedReduction: 30, // percent
        },
      });
    }

    // Check if study time is too long per session
    const avgDuration = schedules?.reduce((acc, s) => acc + s.duration_minutes, 0) / (schedules?.length || 1);
    const attentionSpan = studyPlan.attention_span || 45;
    
    if (avgDuration > attentionSpan * 2 && completionRate < 70) {
      suggestions.push({
        suggestion_type: "split_sessions",
        reason: `Your study sessions average ${Math.round(avgDuration)} minutes, which is more than twice your attention span (${attentionSpan} min). Splitting into shorter sessions may improve retention.`,
        details: {
          currentDuration: Math.round(avgDuration),
          attentionSpan,
          recommendedDuration: attentionSpan,
        },
      });
    }

    // If exam is approaching and scores are low, suggest intensive review
    if (studyPlan.exam_date) {
      const examDate = new Date(studyPlan.exam_date);
      const today = new Date();
      const daysUntilExam = Math.ceil((examDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      
      if (daysUntilExam <= 14 && daysUntilExam > 0) {
        const overallAvg = Object.values(topicScores).reduce((acc, data) => acc + data.total / data.count, 0) / 
                          (Object.keys(topicScores).length || 1);
        
        if (overallAvg < 75) {
          suggestions.push({
            suggestion_type: "intensive_review",
            reason: `Your exam is in ${daysUntilExam} days and your average score is ${Math.round(overallAvg)}%. Consider intensive review focusing on weak areas.`,
            details: {
              daysUntilExam,
              overallAverage: Math.round(overallAvg),
              examDate: studyPlan.exam_date,
            },
          });
        }
      }
    }

    // Clear existing unapplied suggestions for this plan
    await supabaseClient
      .from("plan_suggestions")
      .delete()
      .eq("study_plan_id", studyPlanId)
      .eq("is_applied", false)
      .eq("is_dismissed", false);

    // Insert new suggestions
    if (suggestions.length > 0) {
      const suggestionsToInsert = suggestions.map(s => ({
        user_id: user.id,
        study_plan_id: studyPlanId,
        suggestion_type: s.suggestion_type,
        reason: s.reason,
        details: s.details,
        is_applied: false,
        is_dismissed: false,
      }));

      const { error: insertError } = await supabaseClient
        .from("plan_suggestions")
        .insert(suggestionsToInsert);

      if (insertError) {
        console.error("Error inserting suggestions:", insertError);
        throw new Error("Failed to save suggestions");
      }
    }

    // Fetch and return all active suggestions
    const { data: activeSuggestions, error: fetchError } = await supabaseClient
      .from("plan_suggestions")
      .select("*")
      .eq("study_plan_id", studyPlanId)
      .eq("is_applied", false)
      .eq("is_dismissed", false)
      .order("created_at", { ascending: false });

    if (fetchError) {
      console.error("Error fetching suggestions:", fetchError);
      throw new Error("Failed to fetch suggestions");
    }

    return new Response(JSON.stringify({ 
      suggestions: activeSuggestions,
      analysis: {
        totalTests: testResults?.length || 0,
        weakTopicsCount: weakTopics.length,
        completionRate: Math.round(completionRate),
        avgDuration: Math.round(avgDuration),
      }
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
