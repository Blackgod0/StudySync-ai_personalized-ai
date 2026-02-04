import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface ExplainRequest {
  topic: string;
  subject: string;
  learningStyle: string;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body: ExplainRequest = await req.json();
    const { topic, subject, learningStyle } = body;

    const apiKey = Deno.env.get("LOVABLE_API_KEY");
    if (!apiKey) {
      throw new Error("LOVABLE_API_KEY not configured");
    }

    const prompt = `Explain the topic "${topic}" in a deep, structured, and beginner-friendly manner for a student studying "${subject}" with a ${learningStyle} learning style.

Your explanation must include:

1. A clear introduction explaining what the topic is and why it is important.

2. A point-wise breakdown of the core concepts involved in the topic (4-6 points).

3. Simple explanations for each point using easy-to-understand language.

4. At least two practical examples that demonstrate how the concept is used in real-world or practical scenarios.

5. If applicable, include code snippets or illustrations to improve understanding.

6. Highlight common mistakes or misconceptions learners usually make related to this topic (3-5 items).

7. Provide best practices or tips for applying this concept effectively (3-5 items).

8. End with learning suggestions, such as what to study next, how to practice, or where this topic is commonly used.

9. Provide exactly 3 relevant online resources with real, working URLs.

Format your response as valid JSON with this exact structure:
{
  "introduction": "A clear introduction explaining what the topic is and why it is important...",
  "coreConcepts": [
    {"title": "Concept 1 Title", "explanation": "Simple explanation of this concept..."},
    {"title": "Concept 2 Title", "explanation": "Simple explanation of this concept..."}
  ],
  "practicalExamples": [
    {"title": "Example 1", "description": "Description of the example...", "code": "optional code snippet if applicable"},
    {"title": "Example 2", "description": "Description of the example...", "code": "optional code snippet if applicable"}
  ],
  "commonMistakes": ["Mistake 1", "Mistake 2", "Mistake 3"],
  "bestPractices": ["Best practice 1", "Best practice 2", "Best practice 3"],
  "learningSuggestions": "What to study next, how to practice, where this topic is commonly used...",
  "keyTakeaways": ["Key point 1", "Key point 2", "Key point 3"],
  "resources": [
    {"title": "Resource Title", "url": "https://...", "type": "documentation"},
    {"title": "Tutorial Title", "url": "https://...", "type": "tutorial"},
    {"title": "Additional Resource", "url": "https://...", "type": "article"}
  ]
}

IMPORTANT: Return ONLY valid JSON, no markdown formatting. Make sure code snippets are properly escaped for JSON.`;

    const aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "user", content: prompt }
        ],
        temperature: 0.7,
      }),
    });

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limits exceeded, please try again later." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (aiResponse.status === 402) {
        return new Response(JSON.stringify({ error: "Payment required, please add funds." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await aiResponse.text();
      console.error("AI API error:", errorText);
      throw new Error("Failed to generate explanation");
    }

    const aiData = await aiResponse.json();
    const content = aiData.choices?.[0]?.message?.content || "";

    // Parse the JSON from AI response
    let result;
    try {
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
      
      result = JSON.parse(cleanedContent);
    } catch (parseError) {
      console.error("Failed to parse AI response:", content);
      // Fallback structure if parsing fails
      result = {
        explanation: content,
        keyTakeaways: [],
        resources: []
      };
    }

    return new Response(JSON.stringify(result), {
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
