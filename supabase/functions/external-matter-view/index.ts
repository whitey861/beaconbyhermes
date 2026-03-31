import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceKey);

  try {
    const { token, action, comment, document_id } = await req.json();

    if (!token) {
      return new Response(JSON.stringify({ error: "Token required" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Validate token
    const { data: access, error: accessErr } = await supabase
      .from("legal_matter_access")
      .select("*")
      .eq("external_token", token)
      .gt("external_token_expires_at", new Date().toISOString())
      .single();

    if (accessErr || !access) {
      return new Response(JSON.stringify({
        error: "This link has expired or is no longer valid. Contact the PMHC Legal Services team for a new link.",
      }), {
        status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const matterId = access.matter_id;

    // Handle document download
    if (action === "download_document" && document_id) {
      if (!access.can_view_documents) {
        return new Response(JSON.stringify({ error: "Document access not permitted" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: doc } = await supabase
        .from("legal_matter_documents")
        .select("*")
        .eq("id", document_id)
        .eq("matter_id", matterId)
        .eq("is_privileged", false)
        .eq("is_current_version", true)
        .single();

      if (!doc) {
        return new Response(JSON.stringify({ error: "Document not found or restricted" }), {
          status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: fileData, error: dlErr } = await supabase.storage
        .from("legal-documents")
        .download(doc.storage_path);

      if (dlErr || !fileData) {
        return new Response(JSON.stringify({ error: "Download failed" }), {
          status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      return new Response(fileData, {
        headers: {
          ...corsHeaders,
          "Content-Type": doc.mime_type || "application/octet-stream",
          "Content-Disposition": `attachment; filename="${doc.file_name}"`,
        },
      });
    }

    // Handle add comment
    if (action === "add_comment" && comment) {
      if (!access.can_add_notes) {
        return new Response(JSON.stringify({ error: "Comment access not permitted" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      await supabase.from("legal_matter_notes").insert({
        matter_id: matterId,
        author_external_name: access.external_name,
        body: comment,
        note_type: "general",
        is_internal: false,
        is_privileged: false,
      });

      // Log system note
      await supabase.from("legal_matter_notes").insert({
        matter_id: matterId,
        body: `Comment added by external party ${access.external_name} (${access.external_email})`,
        note_type: "system",
        is_internal: true,
      });

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Default: load matter view data
    const [matterRes, docsRes, notesRes, msRes] = await Promise.all([
      supabase.from("legal_matters").select(`
        id, matter_number, title, description, matter_type, status, priority,
        assigned_to:assigned_to_id(full_name)
      `).eq("id", matterId).single(),

      access.can_view_documents
        ? supabase.from("legal_matter_documents")
            .select("id, title, file_name, mime_type, file_size, document_type, created_at")
            .eq("matter_id", matterId)
            .eq("is_privileged", false)
            .eq("is_current_version", true)
            .order("created_at", { ascending: false })
        : Promise.resolve({ data: [] }),

      supabase.from("legal_matter_notes")
        .select("id, body, note_type, created_at, author:author_id(full_name), author_external_name")
        .eq("matter_id", matterId)
        .eq("is_internal", false)
        .order("created_at", { ascending: true }),

      supabase.from("legal_matter_milestones")
        .select("id, title, due_date, completed_date, is_statutory")
        .eq("matter_id", matterId)
        .order("due_date"),
    ]);

    // Log view
    await supabase.from("legal_matter_notes").insert({
      matter_id: matterId,
      body: `Matter viewed by external party ${access.external_name} at ${new Date().toISOString()}`,
      note_type: "system",
      is_internal: true,
    });

    const matter = matterRes.data;
    const responseData = {
      access: {
        can_view_documents: access.can_view_documents,
        can_add_notes: access.can_add_notes,
        can_view_privileged: access.can_view_privileged,
        external_name: access.external_name,
        external_token_expires_at: access.external_token_expires_at,
      },
      matter: matter ? {
        matter_number: matter.matter_number,
        title: matter.title,
        description: matter.description,
        matter_type: matter.matter_type,
        status: matter.status,
        assigned_officer_name: (matter.assigned_to as any)?.full_name || null,
      } : null,
      documents: docsRes.data || [],
      notes: (notesRes.data || []).map((n: any) => ({
        id: n.id,
        body: n.body,
        note_type: n.note_type,
        created_at: n.created_at,
        author_name: n.author?.full_name || null,
        author_external_name: n.author_external_name,
      })),
      milestones: msRes.data || [],
    };

    return new Response(JSON.stringify(responseData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
