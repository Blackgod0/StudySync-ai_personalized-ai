import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface GenerateRequest {
  topics: string[];
  questionCount: number;
  difficulty: "easy" | "medium" | "hard";
  questionTypes: ("mcq" | "short-answer" | "coding")[];
  adaptiveDifficulty: boolean;
  weakAreaFocus: boolean;
  cognitiveBalance: boolean;
  weakTopics?: string[];
  currentPerformance?: { correct: number; total: number };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const {
      topics,
      questionCount,
      difficulty,
      questionTypes,
      adaptiveDifficulty,
      weakAreaFocus,
      cognitiveBalance,
      weakTopics = [],
      currentPerformance,
    }: GenerateRequest = await req.json();

    if (!topics || topics.length === 0 || !questionCount || !difficulty) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: topics, questionCount, difficulty" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Calculate adjusted difficulty for adaptive mode
    let adjustedDifficulty = difficulty;
    if (adaptiveDifficulty && currentPerformance) {
      const accuracy = currentPerformance.correct / currentPerformance.total;
      if (accuracy >= 0.8 && difficulty !== "hard") {
        adjustedDifficulty = difficulty === "easy" ? "medium" : "hard";
      } else if (accuracy < 0.5 && difficulty !== "easy") {
        adjustedDifficulty = difficulty === "hard" ? "medium" : "easy";
      }
    }

    // Determine topic distribution
    let topicDistribution = topics.join(", ");
    if (weakAreaFocus && weakTopics.length > 0) {
      topicDistribution = `Focus primarily (60%) on weak areas: ${weakTopics.join(", ")}. Also cover: ${topics.filter(t => !weakTopics.includes(t)).join(", ")}`;
    }

    // Build question type instructions
    const typeInstructions = questionTypes.map(type => {
      if (type === "mcq") return "Multiple choice questions with 4 options (A, B, C, D)";
      if (type === "short-answer") return "Short answer questions requiring brief text responses";
      if (type === "coding") return "Coding problems with function implementation";
      return "";
    }).filter(Boolean).join("; ");

    // Cognitive level balance
    const cognitiveInstructions = cognitiveBalance
      ? `Distribute questions across cognitive levels:
        - 30% Recall (knowledge retrieval, definitions, facts)
        - 40% Understanding (concepts, explanations, comparisons)
        - 30% Application (problem-solving, real-world scenarios)`
      : "";

    const systemPrompt = `You are an expert educational assessment creator specializing in adaptive testing. Generate exactly ${questionCount} questions.

TOPIC DISTRIBUTION: ${topicDistribution}
DIFFICULTY LEVEL: ${adjustedDifficulty}
QUESTION TYPES: ${typeInstructions}
${cognitiveInstructions}

For each question include:
- A clear, well-formed question
- For MCQ: Exactly 4 options with one correct answer
- An explanation for the correct answer
- Why each wrong option is incorrect (for MCQ)
- The cognitive level (recall, understanding, or application)
- The specific topic it covers
- The difficulty level (easy, medium, hard)

IMPORTANT: Return ONLY valid JSON, no markdown, no code blocks.`;

    const userPrompt = `Generate ${questionCount} questions about: ${topics.join(", ")}

Return as a JSON object with this exact structure:
{
  "questions": [
    {
      "id": 1,
      "question": "Question text here?",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctAnswer": 0,
      "explanation": "Why the correct answer is right",
      "whyWrongExplanations": ["Why A is wrong if not correct", "Why B is wrong if not correct", "Why C is wrong if not correct", "Why D is wrong if not correct"],
      "cognitiveLevel": "understanding",
      "topic": "Specific topic",
      "difficulty": "${adjustedDifficulty}"
    }
  ]
}

The correctAnswer is the zero-based index (0-3) of the correct option.
Set the whyWrongExplanations to null for the correct answer index.`;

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

    if (!parsed.questions || !Array.isArray(parsed.questions)) {
      throw new Error("Invalid response structure");
    }

    // Validate and sanitize questions
    const questions = parsed.questions.map((q: any, index: number) => ({
      id: index + 1,
      question: String(q.question || ""),
      options: Array.isArray(q.options) ? q.options.slice(0, 4).map(String) : ["A", "B", "C", "D"],
      correctAnswer: typeof q.correctAnswer === "number" ? Math.min(Math.max(0, q.correctAnswer), 3) : 0,
      explanation: String(q.explanation || ""),
      whyWrongExplanations: Array.isArray(q.whyWrongExplanations) ? q.whyWrongExplanations : null,
      cognitiveLevel: ["recall", "understanding", "application"].includes(q.cognitiveLevel) ? q.cognitiveLevel : "understanding",
      topic: String(q.topic || topics[0] || "General"),
      difficulty: ["easy", "medium", "hard"].includes(q.difficulty) ? q.difficulty : adjustedDifficulty,
    }));

    return new Response(
      JSON.stringify({ 
        questions,
        adjustedDifficulty,
        metadata: {
          requestedDifficulty: difficulty,
          adaptedDifficulty: adjustedDifficulty,
          topicsIncluded: topics,
          weakAreasEmphasized: weakAreaFocus ? weakTopics : [],
        }
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error generating adaptive questions:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate questions" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
