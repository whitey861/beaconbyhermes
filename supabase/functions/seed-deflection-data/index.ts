import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  // Get IT workspace
  const { data: itWs } = await supabase.from("workspaces").select("id").eq("slug", "it").single();
  if (!itWs) return new Response(JSON.stringify({ error: "IT workspace not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  const wsId = itWs.id;

  // Seed self-service actions
  const actions = [
    { workspace_id: wsId, name: "Password Reset", slug: "password_reset", icon: "key-round", integration_type: "simulation", description: "Reset your Windows or email password instantly without waiting for IT.", verification_required: "email_otp" },
    { workspace_id: wsId, name: "Account Unlock", slug: "account_unlock", icon: "lock-open", integration_type: "simulation", description: "Unlock your account if you've been locked out after too many login attempts.", verification_required: "email_otp" },
    { workspace_id: wsId, name: "Clear Browser Cache", slug: "clear_cache", icon: "trash-2", integration_type: "simulation", description: "Step-by-step guide to clear your browser cache — fixes most website loading issues.", verification_required: "none" },
    { workspace_id: wsId, name: "Printer Driver Reinstall", slug: "printer_driver", icon: "printer", integration_type: "simulation", description: "Automatically reinstall your default office printer driver.", verification_required: "none" },
    { workspace_id: wsId, name: "VPN Connection Check", slug: "vpn_check", icon: "shield-check", integration_type: "simulation", description: "Run a connectivity check and reset your VPN client configuration.", verification_required: "none" },
  ];

  await supabase.from("self_service_actions").upsert(actions, { onConflict: "slug" });

  // Seed diagnostic trees
  const trees = [
    { workspace_id: wsId, name: "Internet / Network Not Working", slug: "network_issues", description: "Troubleshoot internet and network connectivity problems", icon: "wifi", trigger_keywords: ["internet","network","can't connect","no connection","wifi","ethernet","offline"], is_active: true },
    { workspace_id: wsId, name: "Can't Log In / Password / Account", slug: "login_issues", description: "Fix login, password, and account lockout problems", icon: "lock", trigger_keywords: ["password","login","locked","can't log in","account","forgot password","locked out"], is_active: true },
    { workspace_id: wsId, name: "Printer Not Working", slug: "printer_issues", description: "Resolve printer offline, queue, and quality issues", icon: "printer", trigger_keywords: ["printer","print","printing","can't print","printer offline","printer error"], is_active: true },
    { workspace_id: wsId, name: "Computer Running Slowly", slug: "slow_computer", description: "Speed up a slow or freezing computer", icon: "gauge", trigger_keywords: ["slow","computer slow","laptop slow","freezing","hanging","performance"], is_active: true },
    { workspace_id: wsId, name: "Software / Application Not Working", slug: "software_issues", description: "Fix application crashes, errors, and issues", icon: "app-window", trigger_keywords: ["application","app","software","crashing","not opening","error","frozen"], is_active: true },
  ];

  const treeResults = [];
  for (const tree of trees) {
    const { data } = await supabase.from("diagnostic_trees").upsert(tree, { onConflict: "slug" }).select("id, slug").single();
    if (data) treeResults.push(data);
  }

  // Helper to get tree ID
  const treeId = (slug: string) => treeResults.find(t => t.slug === slug)?.id;

  // Seed nodes for each tree
  const allNodes: any[] = [];

  // Tree 1: Network
  const netId = treeId("network_issues");
  if (netId) {
    allNodes.push(
      { tree_id: netId, node_key: "root", node_type: "question", title: "What are you experiencing?", options: [{ label: "No internet at all", next_node_key: "check_physical" },{ label: "Slow internet", next_node_key: "slow_internet" },{ label: "Can't access a specific website or system", next_node_key: "specific_site" },{ label: "Connected to Wi-Fi but no internet", next_node_key: "wifi_connected" }], sort_order: 0 },
      { tree_id: netId, node_key: "check_physical", node_type: "instruction", title: "Check your network cable", body: "Check your network cable is plugged in firmly at both ends, or if on Wi-Fi, check your Wi-Fi is turned on.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still not working", next_node_key: "check_restart" }], sort_order: 1 },
      { tree_id: netId, node_key: "check_restart", node_type: "instruction", title: "Restart your computer", body: "Restart your computer fully (not sleep — full restart).", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still not working", next_node_key: "check_others" }], sort_order: 2 },
      { tree_id: netId, node_key: "check_others", node_type: "question", title: "Can your colleagues nearby access the internet?", options: [{ label: "Yes, it's just me", next_node_key: "restart_adapter" },{ label: "No, everyone is affected", next_node_key: "outage_escalate" }], sort_order: 3 },
      { tree_id: netId, node_key: "restart_adapter", node_type: "instruction", title: "Reset your network adapter", body: "Open **Settings → Network & Internet → Change adapter options** → right-click your connection → **Disable**, wait 5 seconds, then **Enable**.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still not working", next_node_key: "escalate_network" }], sort_order: 4 },
      { tree_id: netId, node_key: "slow_internet", node_type: "instruction", title: "Close background downloads", body: "Close any large downloads or video streams running in the background and test again.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still slow", next_node_key: "escalate_slow" }], sort_order: 5 },
      { tree_id: netId, node_key: "specific_site", node_type: "instruction", title: "Try a different browser", body: "Try opening the site in a different browser (e.g. if using Chrome, try Edge). Does it work there?", options: [{ label: "Yes, it works in another browser", next_node_key: "clear_cache_node" },{ label: "No, doesn't work anywhere", next_node_key: "escalate_site" }], sort_order: 6 },
      { tree_id: netId, node_key: "clear_cache_node", node_type: "instruction", title: "Clear your browser cache", body: "Your browser cache may be corrupted. Use the self-service cache cleaner below.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still not working", next_node_key: "escalate_site" }], sort_order: 7 },
      { tree_id: netId, node_key: "wifi_connected", node_type: "instruction", title: "Reconnect to Wi-Fi", body: "Disconnect from Wi-Fi, wait 10 seconds, reconnect.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still not working", next_node_key: "escalate_network" }], sort_order: 8 },
      { tree_id: netId, node_key: "resolved", node_type: "resolution", title: "Great — glad that fixed it!", body: "No ticket needed. If the issue comes back, come back here or contact IT.", sort_order: 20 },
      { tree_id: netId, node_key: "outage_escalate", node_type: "escalate", title: "Network outage — multiple users affected", body: "This appears to be a wider outage. Let's get a ticket raised urgently.", prefill_title: "Network outage — multiple users affected", prefill_description: "Multiple staff cannot access the internet. Issue appears to affect more than one person.", sort_order: 21 },
      { tree_id: netId, node_key: "escalate_network", node_type: "escalate", title: "Network connectivity issue", body: "Let's get IT to look at this for you.", prefill_title: "Network connectivity issue", prefill_description: "Unable to connect to the network after trying cable check, restart, and adapter reset.", sort_order: 22 },
      { tree_id: netId, node_key: "escalate_slow", node_type: "escalate", title: "Slow internet speed", body: "Let's get IT to investigate.", prefill_title: "Slow internet speed", prefill_description: "Internet speed is significantly slower than normal after closing background downloads.", sort_order: 23 },
      { tree_id: netId, node_key: "escalate_site", node_type: "escalate", title: "Cannot access specific website/system", body: "Let's get IT to check this.", prefill_title: "Cannot access specific website/system", prefill_description: "Unable to access site/system in any browser. Cache cleared, still not working.", sort_order: 24 },
    );
  }

  // Tree 2: Login/Password
  const loginId = treeId("login_issues");
  if (loginId) {
    allNodes.push(
      { tree_id: loginId, node_key: "root", node_type: "question", title: "What's happening when you try to log in?", options: [{ label: "I've forgotten my password", next_node_key: "forgot_password" },{ label: "My account is locked", next_node_key: "account_locked" },{ label: "Wrong password error even though I know my password", next_node_key: "wrong_password" },{ label: "My account has been disabled", next_node_key: "disabled_escalate" }], sort_order: 0 },
      { tree_id: loginId, node_key: "forgot_password", node_type: "instruction", title: "Reset your password", body: "You can reset your own password instantly using the **self-service Password Reset** tool below — no need to wait for IT.", options: [{ label: "Yes, this worked", next_node_key: "resolved" },{ label: "No, it didn't work", next_node_key: "escalate_password" }], sort_order: 1 },
      { tree_id: loginId, node_key: "account_locked", node_type: "instruction", title: "Unlock your account", body: "Your account can be unlocked instantly using the **self-service Account Unlock** tool below.", options: [{ label: "Yes, this worked", next_node_key: "resolved" },{ label: "No, still locked", next_node_key: "escalate_locked" }], sort_order: 2 },
      { tree_id: loginId, node_key: "wrong_password", node_type: "question", title: "Which system are you trying to log into?", options: [{ label: "Windows / computer login", next_node_key: "forgot_password" },{ label: "Email (Outlook)", next_node_key: "wrong_password_email" },{ label: "A specific application", next_node_key: "escalate_app_password" }], sort_order: 3 },
      { tree_id: loginId, node_key: "wrong_password_email", node_type: "instruction", title: "Restart Outlook", body: "Your email password is the same as your Windows password. If you recently changed your Windows password, restart Outlook.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still not working", next_node_key: "forgot_password" }], sort_order: 4 },
      { tree_id: loginId, node_key: "resolved", node_type: "resolution", title: "Great — glad that fixed it!", body: "No ticket needed. If the issue comes back, come back here or contact IT.", sort_order: 20 },
      { tree_id: loginId, node_key: "disabled_escalate", node_type: "escalate", title: "Account disabled", body: "This needs IT to investigate.", prefill_title: "Account disabled — need reactivation", prefill_description: "My account appears to have been disabled. I am unable to log in.", sort_order: 21 },
      { tree_id: loginId, node_key: "escalate_password", node_type: "escalate", title: "Password reset failed", body: "Let's get IT to help.", prefill_title: "Self-service password reset failed", prefill_description: "The self-service password reset tool did not work. Please assist with a manual reset.", sort_order: 22 },
      { tree_id: loginId, node_key: "escalate_locked", node_type: "escalate", title: "Account unlock failed", body: "Let's get IT to help.", prefill_title: "Account unlock failed — need IT assistance", prefill_description: "Self-service account unlock did not resolve the issue. Account still locked.", sort_order: 23 },
      { tree_id: loginId, node_key: "escalate_app_password", node_type: "escalate", title: "Application login issue", body: "Let's get IT to check this.", prefill_title: "Cannot log in to application", prefill_description: "Unable to log in to application. Password appears correct.", sort_order: 24 },
    );
  }

  // Tree 3: Printer
  const printerId = treeId("printer_issues");
  if (printerId) {
    allNodes.push(
      { tree_id: printerId, node_key: "root", node_type: "question", title: "What is the printer doing?", options: [{ label: "Showing as offline", next_node_key: "printer_offline" },{ label: "Jobs stuck in the queue", next_node_key: "clear_queue" },{ label: "Printing but quality is poor", next_node_key: "quality_issue" },{ label: "Printer not showing in my list", next_node_key: "not_in_list" }], sort_order: 0 },
      { tree_id: printerId, node_key: "printer_offline", node_type: "instruction", title: "Power cycle the printer", body: "Turn the printer off, wait 30 seconds, turn back on. Wait for it to fully start.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still offline", next_node_key: "reinstall_driver" }], sort_order: 1 },
      { tree_id: printerId, node_key: "reinstall_driver", node_type: "instruction", title: "Reinstall printer driver", body: "Try reinstalling the printer driver using the **self-service Printer Driver Reinstall** tool below.", options: [{ label: "Yes, this worked", next_node_key: "resolved" },{ label: "No, still not working", next_node_key: "escalate_printer" }], sort_order: 2 },
      { tree_id: printerId, node_key: "clear_queue", node_type: "instruction", title: "Clear the print queue", body: "Open **Control Panel → Devices and Printers** → right-click your printer → **See what's printing** → **Cancel all documents**. Then try printing again.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still stuck", next_node_key: "restart_spooler" }], sort_order: 3 },
      { tree_id: printerId, node_key: "restart_spooler", node_type: "instruction", title: "Restart Print Spooler", body: "Open the Start menu, search **'Services'**, find **'Print Spooler'**, right-click and select **Restart**.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still not working", next_node_key: "escalate_printer" }], sort_order: 4 },
      { tree_id: printerId, node_key: "quality_issue", node_type: "question", title: "What is the quality issue?", options: [{ label: "Faded or streaky", next_node_key: "escalate_consumables" },{ label: "Wrong colours", next_node_key: "escalate_printer" },{ label: "Smearing / smudging", next_node_key: "escalate_consumables" }], sort_order: 5 },
      { tree_id: printerId, node_key: "not_in_list", node_type: "instruction", title: "Install the printer", body: "Use the **self-service Printer Driver Reinstall** tool to add the correct printer for your location.", options: [{ label: "Yes, this worked", next_node_key: "resolved" },{ label: "No, still not showing", next_node_key: "escalate_printer" }], sort_order: 6 },
      { tree_id: printerId, node_key: "resolved", node_type: "resolution", title: "Great — glad that fixed it!", body: "No ticket needed. If the issue comes back, come back here or contact IT.", sort_order: 20 },
      { tree_id: printerId, node_key: "escalate_printer", node_type: "escalate", title: "Printer issue — IT assistance required", body: "Let's get IT to look at this.", prefill_title: "Printer issue — IT assistance required", prefill_description: "Printer issue not resolved by self-service steps.", sort_order: 21 },
      { tree_id: printerId, node_key: "escalate_consumables", node_type: "escalate", title: "Printer consumables issue", body: "The printer may need new toner or supplies.", prefill_title: "Printer consumables issue — faded/streaky print", prefill_description: "Printer is producing poor quality output. May need toner/ink replacement or drum unit.", sort_order: 22 },
    );
  }

  // Tree 4: Slow Computer
  const slowId = treeId("slow_computer");
  if (slowId) {
    allNodes.push(
      { tree_id: slowId, node_key: "root", node_type: "instruction", title: "Restart your computer", body: "First: restart your computer fully if you haven't in the last 48 hours. A full restart fixes most performance issues.", options: [{ label: "Yes, this helped", next_node_key: "resolved" },{ label: "No, still slow", next_node_key: "check_updates" }], sort_order: 0 },
      { tree_id: slowId, node_key: "check_updates", node_type: "instruction", title: "Check for Windows Updates", body: "Check if Windows Updates are downloading in the background. Open **Settings → Windows Update**. Are updates running?", options: [{ label: "Yes, updates are running", next_node_key: "updates_running" },{ label: "No updates running", next_node_key: "check_startup" }], sort_order: 1 },
      { tree_id: slowId, node_key: "updates_running", node_type: "resolution", title: "Windows Updates in progress", body: "Your computer is installing updates. Performance will return to normal once complete. Leave your computer on and connected tonight to let updates finish.", sort_order: 2 },
      { tree_id: slowId, node_key: "check_startup", node_type: "instruction", title: "Check startup programs", body: "Open **Task Manager** (Ctrl+Shift+Esc) → **Startup** tab. Are there many programs set to start automatically?", options: [{ label: "Yes, lots of startup programs", next_node_key: "escalate_startup" },{ label: "No, looks normal", next_node_key: "escalate_performance" }], sort_order: 3 },
      { tree_id: slowId, node_key: "resolved", node_type: "resolution", title: "Great — glad that fixed it!", body: "No ticket needed. If the issue comes back, come back here or contact IT.", sort_order: 20 },
      { tree_id: slowId, node_key: "escalate_startup", node_type: "escalate", title: "Startup programs need review", body: "Let's get IT to optimise your startup.", prefill_title: "Computer slow — startup programs need review", prefill_description: "Computer is running slowly. Task Manager shows many startup programs. Please review and optimise.", sort_order: 21 },
      { tree_id: slowId, node_key: "escalate_performance", node_type: "escalate", title: "Performance issue", body: "Let's get IT to investigate.", prefill_title: "Computer performance issue", prefill_description: "Computer running slowly. Restarted, no Windows updates running, startup programs appear normal.", sort_order: 22 },
    );
  }

  // Tree 5: Software
  const softId = treeId("software_issues");
  if (softId) {
    allNodes.push(
      { tree_id: softId, node_key: "root", node_type: "question", title: "What is happening with the application?", options: [{ label: "It won't open at all", next_node_key: "wont_open" },{ label: "It crashes or freezes while using it", next_node_key: "crashes" },{ label: "It opens but shows an error message", next_node_key: "error_message" },{ label: "It's running very slowly", next_node_key: "app_slow" }], sort_order: 0 },
      { tree_id: softId, node_key: "wont_open", node_type: "instruction", title: "Run as administrator", body: "Right-click the application and choose **'Run as administrator'**. Does it open now?", options: [{ label: "Yes, it opens now", next_node_key: "escalate_permissions" },{ label: "No, still won't open", next_node_key: "restart_open" }], sort_order: 1 },
      { tree_id: softId, node_key: "restart_open", node_type: "instruction", title: "Restart and try again", body: "Restart your computer, then try opening the application again.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still not opening", next_node_key: "escalate_app" }], sort_order: 2 },
      { tree_id: softId, node_key: "crashes", node_type: "instruction", title: "Close other applications", body: "Close all other open applications, then open just this one. Does it still crash?", options: [{ label: "Yes, still crashes", next_node_key: "escalate_app" },{ label: "No, it works now", next_node_key: "resolved_resources" }], sort_order: 3 },
      { tree_id: softId, node_key: "resolved_resources", node_type: "resolution", title: "Application conflict resolved", body: "Another application was likely conflicting. Try to identify which application causes the conflict and let IT know if it keeps happening.", sort_order: 4 },
      { tree_id: softId, node_key: "error_message", node_type: "question", title: "Can you see an error code or message?", body: "Write it down — you'll need it.", options: [{ label: "Yes, I have the error message", next_node_key: "escalate_with_error" },{ label: "No visible error code", next_node_key: "escalate_app" }], sort_order: 5 },
      { tree_id: softId, node_key: "app_slow", node_type: "instruction", title: "Restart the application", body: "Close the application, wait 30 seconds, reopen it.", options: [{ label: "Yes, this fixed it", next_node_key: "resolved" },{ label: "No, still slow", next_node_key: "escalate_app" }], sort_order: 6 },
      { tree_id: softId, node_key: "resolved", node_type: "resolution", title: "Great — glad that fixed it!", body: "No ticket needed. If the issue comes back, come back here or contact IT.", sort_order: 20 },
      { tree_id: softId, node_key: "escalate_permissions", node_type: "escalate", title: "Application requires admin rights", body: "This may be a permissions issue.", prefill_title: "Application requires admin rights to open", prefill_description: "Application only opens when Run as Administrator is used. Possible permissions issue.", sort_order: 21 },
      { tree_id: softId, node_key: "escalate_app", node_type: "escalate", title: "Application not working", body: "Let's get IT to help.", prefill_title: "Application not working — IT assistance required", prefill_description: "Application is not working correctly. Self-service steps attempted without success.", sort_order: 22 },
      { tree_id: softId, node_key: "escalate_with_error", node_type: "escalate", title: "Application error", body: "Let's include that error message in the ticket.", prefill_title: "Application error — error message visible", prefill_description: "Application is showing an error. Error message: [please paste error here]", sort_order: 23 },
    );
  }

  // Delete existing nodes for these trees, then insert
  for (const tree of treeResults) {
    await supabase.from("diagnostic_nodes").delete().eq("tree_id", tree.id);
  }
  const { error: nodeError } = await supabase.from("diagnostic_nodes").insert(allNodes);

  return new Response(JSON.stringify({ 
    success: true, 
    actions: actions.length, 
    trees: treeResults.length, 
    nodes: allNodes.length,
    nodeError: nodeError?.message 
  }), {
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
});
