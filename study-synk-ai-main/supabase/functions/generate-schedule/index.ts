import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ScheduleRequest {
  studyPlanId: string;
  subject: string;
  currentLevel: string;
  targetGoal: string;
  weeklyHours: number;
  learningStyle: string;
  challenges?: string;
  // Enhanced inputs
  examDate?: string;
  weakTopics?: string[];
  attentionSpan?: number;
  goalType?: string; // exam_prep, concept_building, revision
  revisionFrequency?: string; // daily, weekly, bi_weekly
  // Date range inputs
  startDate?: string;
  endDate?: string;
  totalDays?: number;
  dailyHours?: number;
}

interface DayScheduleItem {
  day: number;
  topic: string;
  description: string;
  segment_type: "learning" | "practice" | "revision";
  priority_weight: number;
  duration_minutes: number;
  resource_links: Array<{ title: string; url: string; type: string }>;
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

    const body: ScheduleRequest = await req.json();
    const { 
      studyPlanId, 
      subject, 
      currentLevel, 
      targetGoal, 
      weeklyHours, 
      learningStyle, 
      challenges,
      examDate,
      weakTopics,
      attentionSpan = 45,
      goalType = "concept_building",
      revisionFrequency = "weekly",
      startDate,
      endDate,
      totalDays: providedTotalDays,
      dailyHours = 2
    } = body;

    // Calculate total days from date range or use provided value
    let totalDays = providedTotalDays || 7;
    let scheduleStartDate = new Date();
    
    if (startDate && endDate) {
      scheduleStartDate = new Date(startDate);
      const scheduleEndDate = new Date(endDate);
      totalDays = Math.ceil((scheduleEndDate.getTime() - scheduleStartDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    }

    // Calculate days until exam if provided
    let daysUntilExam: number | null = null;
    if (examDate) {
      const exam = new Date(examDate);
      const today = new Date();
      daysUntilExam = Math.ceil((exam.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    }

    // Calculate daily study time based on provided dailyHours or derive from weeklyHours
    const dailyMinutes = dailyHours ? dailyHours * 60 : Math.round((weeklyHours * 60) / 7);
    const totalStudyHours = totalDays * (dailyMinutes / 60);
    
    // Determine segment distribution based on goal type
    let segmentDistribution = {
      learning: 0.5,
      practice: 0.3,
      revision: 0.2
    };
    
    if (goalType === "exam_prep") {
      segmentDistribution = { learning: 0.3, practice: 0.4, revision: 0.3 };
    } else if (goalType === "revision") {
      segmentDistribution = { learning: 0.2, practice: 0.3, revision: 0.5 };
    }

    // Build the enhanced AI prompt
    const prompt = `You are an expert education curriculum designer specializing in personalized learning for Indian classroom and exam-oriented education. Create a comprehensive ${totalDays}-day study schedule.

## Student Profile:
- **Subject**: ${subject}
- **Current Level**: ${currentLevel}
- **Target Goal**: ${targetGoal}
- **Goal Type**: ${goalType.replace("_", " ")} (${
      goalType === "exam_prep" ? "Focus on exam strategies, practice problems, and timed practice" :
      goalType === "revision" ? "Focus on reviewing and consolidating existing knowledge" :
      "Focus on building deep understanding of concepts"
    })
- **Learning Style**: ${learningStyle} (${
      learningStyle === "visual" ? "Use diagrams, videos, flowcharts, mind maps" :
      learningStyle === "auditory" ? "Use lectures, discussions, verbal explanations, podcasts" :
      learningStyle === "reading" ? "Use textbooks, notes, written summaries, articles" :
      "Use hands-on practice, projects, experiments, coding"
    })
- **Total Study Period**: ${totalDays} days (${totalStudyHours.toFixed(1)} total hours, ~${dailyMinutes} minutes per day)
- **Attention Span**: ${attentionSpan} minutes (structure sessions accordingly)
${daysUntilExam !== null ? `- **Days Until Exam**: ${daysUntilExam} days (plan accordingly with increasing intensity)` : ""}
${weakTopics && weakTopics.length > 0 ? `- **Weak Topics to Address**: ${weakTopics.join(", ")}` : ""}
${challenges ? `- **Challenges**: ${challenges}` : ""}

## Segment Distribution for ${goalType.replace("_", " ")}:
- Learning (new concepts): ${Math.round(segmentDistribution.learning * 100)}%
- Practice (exercises/problems): ${Math.round(segmentDistribution.practice * 100)}%
- Revision (review/consolidation): ${Math.round(segmentDistribution.revision * 100)}%
${revisionFrequency === "daily" ? "- Include brief revision every day" : 
  revisionFrequency === "weekly" ? "- Include major revision session once per week" : 
  "- Include revision sessions twice a week"}

## Requirements:
1. Create EXACTLY ${totalDays} day entries, one for each day of the study period
2. Each day should have structured segments based on the distribution above
3. Prioritize weak topics with higher priority weights (1-5 scale, 5 = highest)
4. Adapt content format to the student's learning style
5. Structure sessions to fit within ${attentionSpan}-minute attention spans with short breaks
6. For each topic, suggest 2-3 helpful online resources (documentation, tutorials, articles, videos)
7. Progress topics logically from fundamentals to advanced concepts across the ${totalDays} days
${daysUntilExam !== null && daysUntilExam <= 14 ? "8. CRITICAL: Exam is soon! Focus heavily on practice and revision in later days" : ""}

## Response Format:
Return ONLY a valid JSON array with EXACTLY ${totalDays} objects. Each object must have:
- day: number (1-${totalDays})
- topic: string (specific, focused topic)
- description: string (detailed study approach for the learning style, include break suggestions)
- segment_type: "learning" | "practice" | "revision"
- priority_weight: number (1-5, based on importance and whether it's a weak topic)
- duration_minutes: number (allocated time for this day, should be ${dailyMinutes})
- resource_links: array of {title: string, url: string, type: "documentation" | "tutorial" | "article" | "video" | "course"}

Example format for first day:
{
  "day": 1,
  "topic": "Introduction to Variables and Data Types",
  "description": "Start with a visual diagram of Python data types. Watch the recommended video tutorial for 20 mins, then practice with simple exercises. Take a 5-min break every ${attentionSpan} minutes.",
  "segment_type": "learning",
  "priority_weight": 3,
  "duration_minutes": ${dailyMinutes},
  "resource_links": [
    {"title": "Python Official Docs - Data Types", "url": "https://docs.python.org/3/library/stdtypes.html", "type": "documentation"},
    {"title": "Python Tutorial - Variables", "url": "https://www.w3schools.com/python/python_variables.asp", "type": "tutorial"}
  ]
}

Return ONLY the JSON array with ${totalDays} objects, no additional text or markdown.`;

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "user", content: prompt }
        ],
        temperature: 0.7,
      }),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("AI API error:", errorText);
      
      // Check for rate limit errors
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limits exceeded, please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "AI credits exhausted. Please add credits to continue." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      
      throw new Error("Failed to generate schedule from AI");
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content || "";
    
    // Parse the JSON from AI response
    let schedule: DayScheduleItem[];
    try {
      // Clean markdown if present
      let cleanedContent = content.trim();
      if (cleanedContent.startsWith("```json")) {
        cleanedContent = cleanedContent.slice(7);
      } else if (cleanedContent.startsWith("```")) {
        cleanedContent = cleanedContent.slice(3);
      }
      if (cleanedContent.endsWith("```")) {
        cleanedContent = cleanedContent.slice(0, -3);
      }
      cleanedContent = cleanedContent.trim();
      
      // Find JSON array in the response
      const jsonMatch = cleanedContent.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        throw new Error("No JSON array found in response");
      }
      schedule = JSON.parse(jsonMatch[0]);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      throw new Error("Failed to parse schedule from AI response");
    }

    // Generate dates starting from the provided start date or today
    const scheduleEntries = schedule.map((item, index: number) => {
      const dayDate = new Date(scheduleStartDate);
      dayDate.setDate(scheduleStartDate.getDate() + index);
      
      return {
        study_plan_id: studyPlanId,
        user_id: user.id,
        day_number: item.day || index + 1,
        day_date: dayDate.toISOString().split("T")[0],
        topic: item.topic,
        description: item.description,
        duration_minutes: item.duration_minutes || dailyMinutes,
        is_completed: false,
        segment_type: item.segment_type || "learning",
        priority_weight: item.priority_weight || 1,
        resource_links: item.resource_links || [],
      };
    });

    // Insert schedule into database
    const { data: insertedSchedule, error: insertError } = await supabaseClient
      .from("study_schedules")
      .insert(scheduleEntries)
      .select();

    if (insertError) {
      console.error("Insert error:", insertError);
      throw new Error("Failed to save schedule");
    }

    return new Response(JSON.stringify({ schedule: insertedSchedule }), {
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
