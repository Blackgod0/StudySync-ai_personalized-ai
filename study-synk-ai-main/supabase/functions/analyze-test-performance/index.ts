import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface AnalyzeRequest {
  testResults: {
    topic: string;
    difficulty: string;
    totalQuestions: number;
    correctAnswers: number;
    timeTaken: number;
    questionBreakdown: {
      topic: string;
      difficulty: string;
      cognitiveLevel: string;
      correct: boolean;
    }[];
  };
  userId: string;
  existingStudyPlanId?: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { testResults, userId, existingStudyPlanId }: AnalyzeRequest = await req.json();

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Analyze performance patterns
    const scorePercent = (testResults.correctAnswers / testResults.totalQuestions) * 100;
    const avgTimePerQuestion = testResults.timeTaken / testResults.totalQuestions;

    // Group by topic
    const topicPerformance: Record<string, { correct: number; total: number }> = {};
    const difficultyPerformance: Record<string, { correct: number; total: number }> = {};
    const cognitivePerformance: Record<string, { correct: number; total: number }> = {};

    testResults.questionBreakdown.forEach((q) => {
      // Topic
      if (!topicPerformance[q.topic]) topicPerformance[q.topic] = { correct: 0, total: 0 };
      topicPerformance[q.topic].total++;
      if (q.correct) topicPerformance[q.topic].correct++;

      // Difficulty
      if (!difficultyPerformance[q.difficulty]) difficultyPerformance[q.difficulty] = { correct: 0, total: 0 };
      difficultyPerformance[q.difficulty].total++;
      if (q.correct) difficultyPerformance[q.difficulty].correct++;

      // Cognitive
      if (!cognitivePerformance[q.cognitiveLevel]) cognitivePerformance[q.cognitiveLevel] = { correct: 0, total: 0 };
      cognitivePerformance[q.cognitiveLevel].total++;
      if (q.correct) cognitivePerformance[q.cognitiveLevel].correct++;
    });

    // Identify weak areas
    const weakTopics = Object.entries(topicPerformance)
      .filter(([_, data]) => (data.correct / data.total) < 0.6)
      .map(([topic, data]) => ({
        topic,
        accuracy: Math.round((data.correct / data.total) * 100),
      }));

    const weakDifficulties = Object.entries(difficultyPerformance)
      .filter(([_, data]) => (data.correct / data.total) < 0.6)
      .map(([diff, data]) => ({
        difficulty: diff,
        accuracy: Math.round((data.correct / data.total) * 100),
      }));

    const weakCognitiveAreas = Object.entries(cognitivePerformance)
      .filter(([_, data]) => (data.correct / data.total) < 0.6)
      .map(([level, data]) => ({
        level,
        accuracy: Math.round((data.correct / data.total) * 100),
      }));

    // Generate AI recommendations
    const systemPrompt = `You are an educational AI assistant analyzing test performance to provide personalized learning recommendations.

Analyze the following test performance data and provide actionable recommendations:
- Overall Score: ${scorePercent.toFixed(1)}%
- Average Time per Question: ${avgTimePerQuestion.toFixed(0)} seconds
- Weak Topics: ${JSON.stringify(weakTopics)}
- Difficulty Struggles: ${JSON.stringify(weakDifficulties)}
- Cognitive Level Struggles: ${JSON.stringify(weakCognitiveAreas)}

Provide recommendations in JSON format.`;

    const userPrompt = `Based on this test performance, provide:
1. Immediate action items (what to study now)
2. Study plan modifications
3. Practice recommendations
4. Long-term improvement strategy

Return JSON:
{
  "immediateActions": [{"action": "string", "topic": "string", "priority": "high|medium|low"}],
  "studyPlanUpdates": [{"type": "add_topic|increase_time|add_revision", "details": "string"}],
  "practiceRecommendations": [{"topic": "string", "difficulty": "string", "questionCount": number, "focus": "string"}],
  "insights": ["string"],
  "encouragement": "string"
}`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Please add credits to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    let recommendations = {
      immediateActions: [],
      studyPlanUpdates: [],
      practiceRecommendations: [],
      insights: [],
      encouragement: "Keep up the great work!",
    };

    if (content) {
      let cleanedContent = content.trim();
      if (cleanedContent.startsWith("```json")) {
        cleanedContent = cleanedContent.slice(7);
      } else if (cleanedContent.startsWith("```")) {
        cleanedContent = cleanedContent.slice(3);
      }
      if (cleanedContent.endsWith("```")) {
        cleanedContent = cleanedContent.slice(0, -3);
      }
      try {
        recommendations = JSON.parse(cleanedContent.trim());
      } catch {
        console.error("Failed to parse AI recommendations");
      }
    }

    return new Response(
      JSON.stringify({
        analysis: {
          overallScore: scorePercent,
          avgTimePerQuestion,
          topicPerformance,
          difficultyPerformance,
          cognitivePerformance,
          weakTopics,
          weakDifficulties,
          weakCognitiveAreas,
        },
        recommendations,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error analyzing test:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to analyze test" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
