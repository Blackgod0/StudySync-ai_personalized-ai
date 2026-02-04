import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { code, language, question } = await req.json();
    
    if (!code || !language || !question) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: code, language, question" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `You are an expert code reviewer and evaluator. Analyze the submitted code solution for a coding challenge.

Evaluate the code based on:
1. Correctness - Does it solve the problem correctly?
2. Edge cases - Does it handle edge cases?
3. Time complexity - Is it efficient?
4. Space complexity - Memory usage
5. Code quality - Readability, best practices
6. Potential bugs or issues

Be constructive and educational in your feedback.

IMPORTANT: Return ONLY valid JSON, no markdown, no code blocks.`;

    const userPrompt = `Evaluate this ${language} code submission:

PROBLEM:
Title: ${question.title}
Description: ${question.description}
Examples: ${JSON.stringify(question.examples)}
Expected Time Complexity: ${question.timeComplexityExpected}
Expected Space Complexity: ${question.spaceComplexityExpected}

SUBMITTED CODE:
${code}

Return as a JSON object with this exact structure:
{
  "passed": true/false,
  "score": 0-100,
  "correctness": {
    "passed": true/false,
    "feedback": "Feedback on correctness"
  },
  "efficiency": {
    "timeComplexity": "O(?)",
    "spaceComplexity": "O(?)",
    "meetsExpectations": true/false,
    "feedback": "Feedback on efficiency"
  },
  "codeQuality": {
    "score": 0-100,
    "feedback": "Feedback on code quality"
  },
  "testResults": [
    {
      "input": "test input",
      "expectedOutput": "expected",
      "actualOutput": "what the code would produce",
      "passed": true/false
    }
  ],
  "suggestions": ["Improvement suggestion 1", "Improvement suggestion 2"],
  "overallFeedback": "General feedback and encouragement"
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
        temperature: 0.3,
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
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      throw new Error("No content in AI response");
    }

    // Parse the JSON response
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

    const parsed = JSON.parse(cleanedContent);

    return new Response(
      JSON.stringify({ evaluation: parsed }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error evaluating code:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to evaluate code" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
