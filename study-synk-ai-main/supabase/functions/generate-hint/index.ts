import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface HintRequest {
  question: {
    title: string;
    description: string;
    examples: Array<{ input: string; output: string; explanation?: string }>;
    constraints: string[];
    topics?: string[];
    hints?: string[];
  };
  currentCode: string;
  language: string;
  hintLevel: number; // 1-4
  studentContext: {
    skillLevel: string; // beginner, intermediate, advanced
    learningStyle: string; // visual, textual, mixed
    totalAttempts: number;
    failedTestCases: number;
    hasCompilationError: boolean;
    hasRuntimeError: boolean;
    timeSpentMinutes: number;
    recentErrors: string[];
  };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { question, currentCode, language, hintLevel, studentContext }: HintRequest = await req.json();

    if (!question || hintLevel < 1 || hintLevel > 4) {
      return new Response(
        JSON.stringify({ error: "Missing required fields or invalid hint level (1-4)" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Adaptive hint generation based on skill level and learning style
    const skillModifier = studentContext.skillLevel === "beginner" 
      ? "Explain concepts more thoroughly with simple analogies."
      : studentContext.skillLevel === "advanced"
      ? "Be concise and focus on optimization aspects."
      : "Balance explanation with directness.";

    const styleModifier = studentContext.learningStyle === "visual"
      ? "Use step-by-step breakdowns, diagrams described in text, and flow explanations."
      : studentContext.learningStyle === "textual"
      ? "Use structured reasoning, bullet points, and logical progression."
      : "Mix visual descriptions with logical reasoning.";

    const hintLevelDescriptions: Record<number, string> = {
      1: `LEVEL 1 - Conceptual Hint (Very Light):
- Restate the problem in simpler terms
- Highlight key constraints that are often overlooked
- Ask guiding questions to encourage thinking
- Suggest which data structure or concept to review
- DO NOT reveal any algorithm or approach
- Focus on understanding, not solving`,

      2: `LEVEL 2 - Directional Hint (Moderate):
- Suggest the TYPE of algorithm without naming it exactly (e.g., "consider a technique that processes elements from both ends")
- Point out common mistakes students make with this problem type
- Highlight which part of the problem is the key insight
- If there's a pattern, hint at its existence
- Still avoid revealing the complete approach`,

      3: `LEVEL 3 - Technical Hint (Substantial):
- Name the specific algorithm or data structure approach
- Provide partial logic or key steps without complete code
- Explain edge cases that need handling
- Offer pseudo-code fragments (not complete solution)
- Explain WHY this approach works conceptually`,

      4: `LEVEL 4 - Near-Complete Guidance (Maximum):
- Provide structured pseudo-code outline
- Give step-by-step algorithm explanation
- Explain time/space complexity reasoning
- Cover all edge cases
- STILL AVOID providing the actual working code - maintain academic integrity`
    };

    const errorContext = studentContext.recentErrors.length > 0
      ? `The student has encountered these errors: ${studentContext.recentErrors.slice(0, 3).join("; ")}`
      : "";

    const attemptContext = studentContext.totalAttempts > 0
      ? `The student has made ${studentContext.totalAttempts} attempts with ${studentContext.failedTestCases} failed test cases.`
      : "This is the student's first attempt.";

    const timeContext = studentContext.timeSpentMinutes > 10
      ? `The student has been working on this for ${studentContext.timeSpentMinutes} minutes.`
      : "";

    const systemPrompt = `You are an expert coding tutor providing progressive hints. Your goal is to guide students to the solution without directly giving it away.

${skillModifier}
${styleModifier}

CRITICAL RULES:
1. Never provide complete working code
2. Encourage thinking and discovery
3. Be supportive and constructive
4. Adapt language to the student's level
5. ${hintLevelDescriptions[hintLevel]}`;

    const userPrompt = `Generate a Level ${hintLevel} hint for this coding problem:

PROBLEM: ${question.title}
${question.description}

EXAMPLES:
${question.examples.map((ex, i) => `Example ${i + 1}: Input: ${ex.input}, Output: ${ex.output}`).join("\n")}

CONSTRAINTS: ${question.constraints.join(", ")}
TOPICS: ${question.topics?.join(", ") || "General"}
LANGUAGE: ${language}

STUDENT CONTEXT:
- Skill Level: ${studentContext.skillLevel}
- Learning Style: ${studentContext.learningStyle}
${attemptContext}
${timeContext}
${errorContext}

${currentCode ? `CURRENT CODE (analyze for specific guidance):
${currentCode}` : "Student has not written any code yet."}

${question.hints && question.hints.length >= hintLevel ? `
ORIGINAL HINT for this level (use as inspiration, but personalize based on context):
${question.hints[hintLevel - 1]}` : ""}

Return a JSON object:
{
  "hint": "The personalized hint text based on level ${hintLevel}",
  "concept": "Key concept being addressed",
  "encouragement": "Motivational message",
  "nextSteps": ["Suggested action 1", "Suggested action 2"],
  "prerequisiteCheck": "If struggling, suggest this prerequisite topic to review (or null if not applicable)",
  "codeIssueSpotted": "If you spotted an issue in their current code, describe it without giving the fix (or null)"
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
        temperature: 0.5,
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

    // Parse JSON response
    let cleanedContent = content.trim();
    if (cleanedContent.startsWith("```json")) {
      cleanedContent = cleanedContent.slice(7);
    } else if (cleanedContent.startsWith("```")) {
      cleanedContent = cleanedContent.slice(3);
    }
    if (cleanedContent.endsWith("```")) {
      cleanedContent = cleanedContent.slice(0, -3);
    }

    const firstBrace = cleanedContent.indexOf("{");
    const lastBrace = cleanedContent.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1) {
      cleanedContent = cleanedContent.slice(firstBrace, lastBrace + 1);
    }

    const parsed = JSON.parse(cleanedContent.trim());

    return new Response(
      JSON.stringify({ 
        hint: parsed,
        level: hintLevel,
        maxLevel: 4
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error generating hint:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate hint" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
