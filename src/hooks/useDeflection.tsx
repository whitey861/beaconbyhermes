import { useCallback, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

// Generate a unique session ID for this browser tab
const SESSION_ID = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

export function useDeflection(workspaceId: string | null) {
  const { user } = useAuth();
  const eventIdRef = useRef<string | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  const logEvent = useCallback(async (data: {
    entry_point: string;
    outcome?: string;
    articles_shown?: string[];
    diagnostic_tree_id?: string;
    ai_response_shown?: boolean;
    self_service_shown?: boolean;
    article_id_clicked?: string;
    submitted_request_id?: string;
  }) => {
    if (!workspaceId) return null;

    const timeSpent = Math.round((Date.now() - startTimeRef.current) / 1000);

    if (eventIdRef.current && data.outcome) {
      // Update existing event
      const { error } = await supabase.from("deflection_events").update({
        outcome: data.outcome,
        articles_shown: data.articles_shown,
        article_id_clicked: data.article_id_clicked,
        submitted_request_id: data.submitted_request_id,
        ai_response_shown: data.ai_response_shown,
        self_service_shown: data.self_service_shown,
        time_spent_seconds: timeSpent,
        updated_at: new Date().toISOString(),
      } as any).eq("id", eventIdRef.current);
      return eventIdRef.current;
    }

    // Create new event
    const { data: result } = await supabase.from("deflection_events").insert({
      session_id: SESSION_ID,
      profile_id: user?.id ?? null,
      workspace_id: workspaceId,
      entry_point: data.entry_point,
      outcome: data.outcome ?? "pending",
      articles_shown: data.articles_shown,
      diagnostic_tree_id: data.diagnostic_tree_id,
      ai_response_shown: data.ai_response_shown ?? false,
      self_service_shown: data.self_service_shown ?? false,
      article_id_clicked: data.article_id_clicked,
      submitted_request_id: data.submitted_request_id,
      time_spent_seconds: timeSpent,
    } as any).select("id").single();

    if (result) {
      eventIdRef.current = (result as any).id;
    }
    return (result as any)?.id ?? null;
  }, [workspaceId, user?.id]);

  const resetSession = useCallback(() => {
    eventIdRef.current = null;
    startTimeRef.current = Date.now();
  }, []);

  return { logEvent, resetSession, sessionId: SESSION_ID };
}
