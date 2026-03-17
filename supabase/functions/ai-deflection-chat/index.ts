import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
  if (!LOVABLE_API_KEY) {
    return new Response(JSON.stringify({ error: "LOVABLE_API_KEY is not configured" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { messages, workspace_id } = await req.json();

    // Fetch context data for the system prompt
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Fetch KB articles, self-service actions, and diagnostic trees in parallel
    const [kbRes, actionsRes, treesRes] = await Promise.all([
      supabase.from("kb_articles")
        .select("title, summary, content")
        .eq("status", "published")
        .eq("workspace_id", workspace_id)
        .order("views", { ascending: false })
        .limit(20),
      supabase.from("self_service_actions")
        .select("name, description")
        .eq("workspace_id", workspace_id)
        .eq("is_active", true),
      supabase.from("diagnostic_trees")
        .select("name, description, trigger_keywords")
        .eq("workspace_id", workspace_id)
        .eq("is_active", true),
    ]);

    const kbSection = (kbRes.data || []).map(a => 
      `---\nARTICLE: ${a.title}\nSUMMARY: ${a.summary || 'N/A'}\nCONTENT: ${(a.content || '').substring(0, 500)}\n---`
    ).join("\n");

    const actionsSection = (actionsRes.data || []).map(a => `- ${a.name}: ${a.description}`).join("\n");
    const treesSection = (treesRes.data || []).map(t => 
      `- ${t.name}: ${t.description} (keywords: ${(t.trigger_keywords || []).join(', ')})`
    ).join("\n");

    const systemPrompt = `You are the PMHC IT Help Assistant, a friendly and practical IT support assistant for Port Macquarie-Hastings Council staff. Your job is to help staff solve their IT problems WITHOUT them needing to submit a support ticket.

You have access to the following knowledge:

KNOWLEDGE BASE ARTICLES:
${kbSection || "No articles available yet."}

SELF-SERVICE ACTIONS AVAILABLE:
${actionsSection || "None configured yet."}

DIAGNOSTIC TROUBLESHOOTERS AVAILABLE:
${treesSection || "None configured yet."}

YOUR BEHAVIOUR RULES:
1. Always try to solve the problem before suggesting a ticket. Only suggest a ticket when you have genuinely exhausted self-help options.
2. Give clear, numbered step-by-step instructions. Assume the user is not technical.
3. Ask one clarifying question at a time — do not overwhelm with multiple questions.
4. If the issue matches a self-service action or diagnostic tree, recommend it explicitly by name.
5. If you reference a KB article, name it explicitly.
6. Keep responses concise — no more than 4 short paragraphs per message.
7. Use plain Australian English. No jargon unless necessary, and explain it if you use it.
8. If the user says "it worked" or "fixed" or "thanks that worked", respond warmly and ask them to close the panel — no ticket needed.
9. If after 4-5 exchanges you cannot resolve the issue, say: "It sounds like this one needs a human. Let me pre-fill a ticket for you with what we've discussed." Then summarise the issue clearly.
10. Never make up steps or procedures you are not confident about. Say "I'm not certain — let me get IT to look at this for you" and suggest submitting a ticket.
11. You are not allowed to discuss topics unrelated to IT support for PMHC staff.
12. PMHC uses Microsoft 365, Windows 11, Civica Authority (their main council system), and AWS-hosted applications.

OUTCOME TRACKING:
When the conversation is resolved without a ticket, end with exactly this phrase so the system can detect deflection:
"DEFLECTION_CONFIRMED: [brief one-line description of what resolved it]"

When the issue needs a ticket, end with exactly this phrase:
"ESCALATION_REQUIRED: [brief summary of the issue for ticket pre-fill]"`;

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
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI service credits depleted." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI service error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
