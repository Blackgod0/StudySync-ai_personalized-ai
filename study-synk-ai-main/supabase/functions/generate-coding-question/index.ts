import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Escape only the control characters *inside JSON string values*.
// (Escaping globally breaks JSON because newlines are valid whitespace between tokens.)
function escapeControlCharsInJsonStrings(input: string): string {
  let out = "";
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (!inString) {
      if (ch === '"') {
        inString = true;
      }
      out += ch;
      continue;
    }

    // Inside a string
    if (escaped) {
      out += ch;
      escaped = false;
      continue;
    }

    if (ch === "\\") {
      out += ch;
      escaped = true;
      continue;
    }

    if (ch === '"') {
      out += ch;
      inString = false;
      continue;
    }

    const code = ch.charCodeAt(0);
    if (code < 0x20) {
      switch (ch) {
        case "\n":
          out += "\\n";
          break;
        case "\r":
          out += "\\r";
          break;
        case "\t":
          out += "\\t";
          break;
        case "\b":
          out += "\\b";
          break;
        case "\f":
          out += "\\f";
          break;
        default:
          out += `\\u${code.toString(16).padStart(4, "0")}`;
      }
      continue;
    }

    // These are not allowed in JSON strings either.
    if (ch === "\u2028") {
      out += "\\u2028";
      continue;
    }
    if (ch === "\u2029") {
      out += "\\u2029";
      continue;
    }

    out += ch;
  }

  return out;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { difficulty, language, topic } = await req.json();
    
    if (!difficulty || !language) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: difficulty, language" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const topicInstruction = topic ? ` focusing on the topic: ${topic}` : "";
    console.log(`Generating ${difficulty} ${language} coding question${topic ? ` on ${topic}` : ""}...`);

    const systemPrompt = `You are an expert coding interview question creator. Generate a coding challenge at ${difficulty} difficulty level for ${language}${topicInstruction}. Return ONLY valid JSON.`;

    const topicContext = topic ? ` The problem MUST be related to: ${topic}.` : "";
    
    const userPrompt = `Create a ${difficulty} coding challenge for ${language}.${topicContext}

Return a JSON object with these fields:
{
  "title": "Descriptive problem title",
  "description": "Clear problem description explaining what to solve. Include context about when this problem type appears in real-world applications or interviews.",
  "inputFormat": "Describe the input format (e.g., 'An array of integers nums and a target integer')",
  "outputFormat": "Describe the output format (e.g., 'Return the indices of the two numbers')",
  "examples": [
    {
      "input": "nums = [2, 7, 11, 15], target = 9",
      "output": "[0, 1]",
      "explanation": "Because nums[0] + nums[1] == 9, we return [0, 1]"
    },
    {
      "input": "nums = [3, 2, 4], target = 6",
      "output": "[1, 2]",
      "explanation": "nums[1] + nums[2] == 6"
    },
    {
      "input": "nums = [3, 3], target = 6",
      "output": "[0, 1]",
      "explanation": "Edge case with duplicate values"
    }
  ],
  "constraints": [
    "2 <= nums.length <= 10^4",
    "-10^9 <= nums[i] <= 10^9",
    "Only one valid answer exists"
  ],
  "starterCode": "function solution(nums, target) {\n  // Your code here\n}",
  "hints": [
    "First hint - subtle direction",
    "Second hint - more specific approach",
    "Third hint - almost the solution approach"
  ],
  "topics": ["Array", "Hash Table"],
  "timeComplexityExpected": "O(n)",
  "spaceComplexityExpected": "O(n)",
  "optimalSolution": {
    "code": "// Complete working solution with comments",
    "explanation": "Step by step explanation of the algorithm with complexity analysis",
    "approach": "Hash Map / Two-pass approach",
    "timeComplexity": "O(n)",
    "spaceComplexity": "O(n)"
  }
}

REQUIREMENTS:
1. Provide at least 3 detailed examples including edge cases
2. Include 3 progressive hints (from subtle to more direct)
3. Constraints should be specific with numeric bounds
4. The optimal solution MUST be complete, working code
5. Topics array should accurately reflect the data structures/algorithms involved
6. For ${difficulty} difficulty, ensure appropriate complexity (easy: basic loops/conditions, medium: requires algorithmic thinking, hard: requires optimal data structure choices)`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 4000,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      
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
    console.log("AI response received:", JSON.stringify(data).substring(0, 200));

    // Try multiple ways to extract content
    let content = data.choices?.[0]?.message?.content;
    
    if (!content && data.choices?.[0]?.text) {
      content = data.choices[0].text;
    }
    
    if (!content && typeof data.content === 'string') {
      content = data.content;
    }

    if (!content) {
      console.error("Full AI response:", JSON.stringify(data));
      throw new Error("No content in AI response. Please try again.");
    }

    // Parse the JSON response - handle markdown code blocks
    let cleanedContent = content.trim();
    
    // Remove markdown code blocks if present
    const jsonMatch = cleanedContent.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (jsonMatch) {
      cleanedContent = jsonMatch[1].trim();
    } else if (cleanedContent.startsWith("```")) {
      cleanedContent = cleanedContent.replace(/^```(?:json)?/, "").replace(/```$/, "").trim();
    }

    // If the model added leading/trailing prose, keep only the JSON object.
    const firstBrace = cleanedContent.indexOf("{");
    const lastBrace = cleanedContent.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      cleanedContent = cleanedContent.slice(firstBrace, lastBrace + 1);
    }

    // Fix control characters *inside string values* (common in starterCode / optimalSolution.code).
    cleanedContent = escapeControlCharsInJsonStrings(cleanedContent);

    console.log("Parsing JSON content...");
    const parsed = JSON.parse(cleanedContent);

    // Validate required fields
    if (!parsed.title || !parsed.description) {
      throw new Error("Invalid question format from AI");
    }

    // Ensure examples array exists and has proper format
    if (!parsed.examples || !Array.isArray(parsed.examples) || parsed.examples.length === 0) {
      parsed.examples = [
        {
          input: "Example input",
          output: "Expected output",
          explanation: "This is a sample example. The AI did not generate proper examples."
        }
      ];
    }

    // Validate each example has required fields
    parsed.examples = parsed.examples.map((ex: any, idx: number) => ({
      input: ex.input || `Input ${idx + 1}`,
      output: ex.output || `Output ${idx + 1}`,
      explanation: ex.explanation || ""
    }));

    // Ensure constraints array exists
    if (!parsed.constraints || !Array.isArray(parsed.constraints)) {
      parsed.constraints = ["No specific constraints provided"];
    }

    console.log("Question generated successfully:", parsed.title, "with", parsed.examples.length, "examples");

    return new Response(
      JSON.stringify({ question: parsed }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error generating question:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate question" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
