import { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useDeflection } from "@/hooks/useDeflection";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { X, Send, Bot, User, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Message {
  role: "user" | "assistant";
  content: string;
}

interface AIAssistantPanelProps {
  open: boolean;
  onClose: () => void;
  workspaceId: string;
  onEscalate?: (title: string, description: string) => void;
}

export default function AIAssistantPanel({ open, onClose, workspaceId, onEscalate }: AIAssistantPanelProps) {
  const { profile } = useAuth();
  const { logEvent, sessionId } = useDeflection(workspaceId);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const firstName = profile?.full_name?.split(" ")[0] ?? "there";

  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([{
        role: "assistant",
        content: `Hi ${firstName}! I'm the PMHC IT Help Assistant. Tell me what's going wrong and I'll try to fix it with you right now — no ticket needed if I can help.\n\nWhat's the issue you're experiencing?`
      }]);
      logEvent({ entry_point: "ai_assistant", ai_response_shown: true });
    }
  }, [open]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const send = useCallback(async () => {
    if (!input.trim() || isLoading) return;

    const userMsg: Message = { role: "user", content: input.trim() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setIsLoading(true);

    let assistantText = "";

    try {
      const CHAT_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-deflection-chat`;
      const resp = await fetch(CHAT_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
        },
        body: JSON.stringify({
          messages: newMessages.map(m => ({ role: m.role, content: m.content })),
          workspace_id: workspaceId,
        }),
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: "AI service error" }));
        toast.error(err.error || "Failed to get response");
        setIsLoading(false);
        return;
      }

      if (!resp.body) {
        setIsLoading(false);
        return;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);
          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;
          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") break;
          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              assistantText += content;
              setMessages(prev => {
                const last = prev[prev.length - 1];
                if (last?.role === "assistant" && prev.length > newMessages.length) {
                  return prev.map((m, i) => i === prev.length - 1 ? { ...m, content: assistantText } : m);
                }
                return [...prev, { role: "assistant", content: assistantText }];
              });
            }
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }

      // Check for outcome markers
      if (assistantText.includes("DEFLECTION_CONFIRMED:")) {
        await logEvent({ entry_point: "ai_assistant", outcome: "deflected_ai", ai_response_shown: true });
      } else if (assistantText.includes("ESCALATION_REQUIRED:")) {
        const match = assistantText.match(/ESCALATION_REQUIRED:\s*(.+)/);
        if (match && onEscalate) {
          onEscalate("IT Support Request", match[1].trim());
        }
        await logEvent({ entry_point: "ai_assistant", outcome: "submitted_anyway", ai_response_shown: true });
      }

      // Log conversation
      await supabase.from("ai_assistant_logs").insert({
        session_id: sessionId,
        profile_id: profile?.id,
        workspace_id: workspaceId,
        messages: [...newMessages, { role: "assistant", content: assistantText }],
        total_messages: newMessages.length + 1,
        outcome: assistantText.includes("DEFLECTION_CONFIRMED:") ? "deflected" :
                 assistantText.includes("ESCALATION_REQUIRED:") ? "escalated" : null,
      } as any).catch(() => {});

    } catch (e) {
      console.error(e);
      toast.error("Failed to get AI response");
    } finally {
      setIsLoading(false);
    }
  }, [input, messages, isLoading, workspaceId, profile, sessionId, logEvent, onEscalate]);

  if (!open) return null;

  return (
    <div className="fixed right-0 top-0 bottom-0 w-[420px] max-w-full bg-card border-l shadow-xl z-50 flex flex-col">
      {/* Header */}
      <div className="p-4 border-b bg-[#1B4F8A] text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5" />
            <div>
              <h3 className="text-sm font-semibold">IT Help Assistant</h3>
              <p className="text-2xs opacity-80">Powered by AI — available 24/7</p>
            </div>
          </div>
          <Button variant="ghost" size="icon" className="h-7 w-7 text-white hover:bg-white/20" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <p className="text-2xs opacity-60 mt-2">This assistant uses AI and may not always be correct. For urgent issues, submit a ticket.</p>
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg, i) => (
          <div key={i} className={`flex gap-2 ${msg.role === "user" ? "justify-end" : ""}`}>
            {msg.role === "assistant" && (
              <div className="h-6 w-6 rounded-full bg-[#1B4F8A] flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="h-3 w-3 text-white" />
              </div>
            )}
            <div className={`max-w-[80%] rounded-lg px-3 py-2 text-sm ${
              msg.role === "user"
                ? "bg-muted text-foreground"
                : "bg-[#1B4F8A]/10 text-foreground"
            }`}>
              <div className="whitespace-pre-wrap">{
                msg.content
                  .replace(/DEFLECTION_CONFIRMED:.*$/m, "")
                  .replace(/ESCALATION_REQUIRED:.*$/m, "")
                  .trim()
              }</div>
            </div>
            {msg.role === "user" && (
              <div className="h-6 w-6 rounded-full bg-muted flex items-center justify-center shrink-0 mt-0.5">
                <User className="h-3 w-3" />
              </div>
            )}
          </div>
        ))}
        {isLoading && messages[messages.length - 1]?.role !== "assistant" && (
          <div className="flex gap-2">
            <div className="h-6 w-6 rounded-full bg-[#1B4F8A] flex items-center justify-center shrink-0">
              <Bot className="h-3 w-3 text-white" />
            </div>
            <div className="bg-[#1B4F8A]/10 rounded-lg px-3 py-2">
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="p-3 border-t">
        <form onSubmit={e => { e.preventDefault(); send(); }} className="flex gap-2">
          <Input
            value={input}
            onChange={e => setInput(e.target.value)}
            placeholder="Describe your IT issue..."
            className="flex-1 h-9 text-sm"
            disabled={isLoading}
            autoFocus
          />
          <Button type="submit" size="icon" className="h-9 w-9 bg-[#1B4F8A] hover:bg-[#1B4F8A]/90" disabled={!input.trim() || isLoading}>
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
