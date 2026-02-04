import { serve } from "https://deno.land/std@0.190.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface StudyReminderRequest {
  email: string;
  topic: string;
  date: string;
  duration: number;
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const resendApiKey = Deno.env.get("RESEND_API_KEY");
    
    if (!resendApiKey) {
      console.log("RESEND_API_KEY not configured, skipping email");
      return new Response(
        JSON.stringify({ success: false, message: "Email not configured" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { email, topic, date, duration }: StudyReminderRequest = await req.json();

    if (!email || !topic) {
      throw new Error("Missing required fields");
    }

    const formattedDate = new Date(date).toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });

    const emailHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Study Reminder</title>
        </head>
        <body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #0f172a;">
          <div style="max-width: 600px; margin: 0 auto; padding: 40px 20px;">
            <div style="background: linear-gradient(135deg, #1e293b 0%, #0f172a 100%); border-radius: 16px; padding: 32px; border: 1px solid #334155;">
              <!-- Header -->
              <div style="text-align: center; margin-bottom: 32px;">
                <div style="display: inline-block; background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); padding: 12px 24px; border-radius: 12px; margin-bottom: 16px;">
                  <span style="font-size: 24px;">📚</span>
                </div>
                <h1 style="color: #f8fafc; font-size: 24px; margin: 0;">Study Reminder</h1>
              </div>
              
              <!-- Content -->
              <div style="background: #1e293b; border-radius: 12px; padding: 24px; margin-bottom: 24px; border: 1px solid #334155;">
                <p style="color: #94a3b8; margin: 0 0 16px 0; font-size: 14px;">It's time to study!</p>
                
                <div style="margin-bottom: 16px;">
                  <p style="color: #64748b; font-size: 12px; margin: 0 0 4px 0; text-transform: uppercase; letter-spacing: 0.5px;">Topic</p>
                  <p style="color: #f8fafc; font-size: 18px; font-weight: 600; margin: 0;">${topic}</p>
                </div>
                
                <div style="display: flex; gap: 24px;">
                  <div>
                    <p style="color: #64748b; font-size: 12px; margin: 0 0 4px 0; text-transform: uppercase; letter-spacing: 0.5px;">Date</p>
                    <p style="color: #e2e8f0; font-size: 14px; margin: 0;">${formattedDate}</p>
                  </div>
                  <div>
                    <p style="color: #64748b; font-size: 12px; margin: 0 0 4px 0; text-transform: uppercase; letter-spacing: 0.5px;">Duration</p>
                    <p style="color: #e2e8f0; font-size: 14px; margin: 0;">${duration} minutes</p>
                  </div>
                </div>
              </div>
              
              <!-- CTA -->
              <div style="text-align: center;">
                <p style="color: #94a3b8; font-size: 14px; margin: 0 0 16px 0;">
                  Stay focused and make the most of your study session! 🎯
                </p>
              </div>
              
              <!-- Footer -->
              <div style="text-align: center; margin-top: 32px; padding-top: 24px; border-top: 1px solid #334155;">
                <p style="color: #64748b; font-size: 12px; margin: 0;">
                  Sent by StudySync AI
                </p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;

    // Send email using Resend API directly
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${resendApiKey}`,
      },
      body: JSON.stringify({
        from: "StudySync <onboarding@resend.dev>",
        to: [email],
        subject: `📚 Study Reminder: ${topic}`,
        html: emailHtml,
      }),
    });

    const emailData = await emailResponse.json();
    console.log("Study reminder email sent:", emailData);

    return new Response(
      JSON.stringify({ success: true, data: emailData }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    console.error("Error sending study reminder:", error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
