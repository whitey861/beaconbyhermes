import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { FileText, Search } from "lucide-react";

interface CannedResponsePickerProps {
  request: any;
  agentName: string;
  onInsert: (body: string) => void;
}

export function CannedResponsePicker({ request, agentName, onInsert }: CannedResponsePickerProps) {
  const { currentWorkspaceId, currentWorkspaceName } = useWorkspace();
  const [responses, setResponses] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (currentWorkspaceId && open) {
      supabase
        .from("canned_responses")
        .select("id, name, body")
        .eq("workspace_id", currentWorkspaceId)
        .eq("is_active", true)
        .order("name")
        .then(({ data }) => { if (data) setResponses(data); });
    }
  }, [currentWorkspaceId, open]);

  const substituteFields = (body: string) => {
    const subs: Record<string, string> = {
      "{{request_number}}": request?.request_number ?? "",
      "{{requester_name}}": request?.requester?.full_name ?? "",
      "{{requester_first_name}}": request?.requester?.full_name?.split(" ")[0] ?? "",
      "{{agent_name}}": agentName,
      "{{priority}}": request?.priority ?? "",
      "{{resolution_due}}": request?.resolution_due_at
        ? new Date(request.resolution_due_at).toLocaleDateString("en-AU")
        : "N/A",
      "{{workspace_name}}": currentWorkspaceName ?? "",
      "{{service_name}}": request?.service?.name ?? "",
    };
    let result = body;
    for (const [k, v] of Object.entries(subs)) {
      result = result.replaceAll(k, v);
    }
    return result;
  };

  const filtered = responses.filter(r => r.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 text-xs gap-1">
          <FileText className="h-3 w-3" /> Canned
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start">
        <div className="p-2 border-b">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search..."
              className="h-7 pl-7 text-xs"
            />
          </div>
        </div>
        <ScrollArea className="max-h-[200px]">
          {filtered.length === 0 ? (
            <p className="p-3 text-xs text-muted-foreground text-center">No responses</p>
          ) : (
            filtered.map(r => (
              <button
                key={r.id}
                className="w-full text-left px-3 py-2 text-xs hover:bg-muted/50 transition-colors border-b last:border-b-0"
                onClick={() => {
                  onInsert(substituteFields(r.body));
                  setOpen(false);
                }}
              >
                {r.name}
              </button>
            ))
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
