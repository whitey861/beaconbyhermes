import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Lock, Send } from "lucide-react";
import { toast } from "sonner";

interface Note {
  id: string;
  body: string;
  created_at: string;
  author?: { full_name: string; avatar_url?: string } | null;
}

interface AgentNotesSectionProps {
  notes: Note[];
  entityType: "change" | "problem";
  entityId: string;
  onNoteAdded: () => void;
}

export function AgentNotesSection({ notes, entityType, entityId, onNoteAdded }: AgentNotesSectionProps) {
  const { user } = useAuth();
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);

  const tableName = entityType === "change" ? "itil_change_notes" : "itil_problem_notes";
  const fkColumn = entityType === "change" ? "change_id" : "problem_id";

  const handleSend = async () => {
    if (!body.trim() || !user) return;
    setSending(true);
    const { error } = await supabase.from(tableName as any).insert({
      [fkColumn]: entityId,
      author_id: user.id,
      body: body.trim(),
    } as any);
    if (error) {
      toast.error(error.message);
    } else {
      setBody("");
      toast.success("Note added");
      onNoteAdded();
    }
    setSending(false);
  };

  const initials = (name?: string) =>
    name?.split(" ").map(n => n[0]).join("").toUpperCase().slice(0, 2) ?? "?";

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 text-warning" />
          Internal Notes
          <Badge variant="outline" className="text-[9px] px-1 border-warning/30 text-warning ml-1">
            Agents only
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {notes.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-2">No notes yet</p>
        )}
        {notes.map(n => (
          <div key={n.id} className="p-3 rounded-md border bg-warning/5 border-warning/20">
            <div className="flex items-center gap-2 mb-1.5">
              <Avatar className="h-5 w-5">
                <AvatarFallback className="text-[9px] bg-muted">
                  {initials(n.author?.full_name)}
                </AvatarFallback>
              </Avatar>
              <span className="text-xs font-medium">{n.author?.full_name}</span>
              <span className="text-2xs text-muted-foreground ml-auto">
                {new Date(n.created_at).toLocaleString("en-AU", {
                  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
                })}
              </span>
            </div>
            <p className="text-sm whitespace-pre-wrap">{n.body}</p>
          </div>
        ))}

        {/* Composer */}
        <div className="flex gap-2">
          <Textarea
            placeholder="Add an internal note..."
            value={body}
            onChange={e => setBody(e.target.value)}
            className="text-sm min-h-[60px] flex-1"
          />
          <Button
            size="icon"
            className="h-10 w-10 flex-shrink-0 self-end"
            onClick={handleSend}
            disabled={!body.trim() || sending}
          >
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
