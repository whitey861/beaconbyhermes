import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const TEST_USERS = [
  { email: "admin@pmhc.test", password: "Test1234!", fullName: "Alice Admin", role: "super_admin" },
  { email: "it.agent@pmhc.test", password: "Test1234!", fullName: "Ian IT-Agent", role: "staff", workspace: "it" },
  { email: "hr.agent@pmhc.test", password: "Test1234!", fullName: "Hannah HR-Agent", role: "staff", workspace: "hr" },
  { email: "staff@pmhc.test", password: "Test1234!", fullName: "Sam Staff", role: "staff" },
  { email: "legal.agent@pmhc.test", password: "Test1234!", fullName: "Laura Legal-Agent", role: "staff", workspace: "legal" },
];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const results: any[] = [];

  for (const u of TEST_USERS) {
    // Check if user exists
    const { data: existingUsers } = await supabase.auth.admin.listUsers();
    const existing = existingUsers?.users?.find((x: any) => x.email === u.email);
    
    let userId: string;
    if (existing) {
      userId = existing.id;
      results.push({ email: u.email, status: "already_exists", id: userId });
    } else {
      const { data, error } = await supabase.auth.admin.createUser({
        email: u.email,
        password: u.password,
        email_confirm: true,
        user_metadata: { full_name: u.fullName },
      });
      if (error) { results.push({ email: u.email, error: error.message }); continue; }
      userId = data.user.id;
      results.push({ email: u.email, status: "created", id: userId });
    }

    // Update profile role
    if (u.role === "super_admin") {
      await supabase.from("profiles").update({ platform_role: "super_admin" }).eq("id", userId);
    }

    // Add as workspace agent
    if (u.workspace) {
      const { data: ws } = await supabase.from("workspaces").select("id").eq("slug", u.workspace).single();
      if (ws) {
        await supabase.from("workspace_agents").upsert(
          { workspace_id: ws.id, profile_id: userId, workspace_role: "agent", is_active: true },
          { onConflict: "workspace_id,profile_id" }
        );
      }
    }
  }

  return new Response(JSON.stringify({ results }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
