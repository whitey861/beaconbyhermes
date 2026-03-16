import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, Search } from "lucide-react";
import { format } from "date-fns";
import { exportCSV } from "@/lib/reportExport";

export default function AuditLogTab() {
  const [history, setHistory] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    supabase.from("request_history")
      .select("id, created_at, change_type, field_name, old_value, new_value, note, changed_by:profiles!request_history_changed_by_fkey(full_name), request:requests!request_history_request_id_fkey(request_number, workspace_id)")
      .order("created_at", { ascending: false })
      .limit(200)
      .then(({ data }) => { setHistory(data ?? []); setLoading(false); });
  }, []);

  const filtered = history.filter(h => {
    if (!search) return true;
    const s = search.toLowerCase();
    return h.changed_by?.full_name?.toLowerCase().includes(s) ||
      h.request?.request_number?.toLowerCase().includes(s) ||
      h.change_type?.toLowerCase().includes(s) ||
      h.field_name?.toLowerCase().includes(s);
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Search audit log..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-xs" />
        </div>
        <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() =>
          exportCSV("audit_log", ["Date", "User", "Action", "Field", "Old Value", "New Value", "Request"],
            filtered.map(h => [h.created_at, h.changed_by?.full_name, h.change_type, h.field_name, h.old_value, h.new_value, h.request?.request_number]))
        }><Download className="h-3 w-3 mr-1" /> CSV</Button>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? <p className="text-xs text-muted-foreground p-4">Loading...</p> : (
            <div className="overflow-x-auto">
              <table className="w-full table-dense">
                <thead><tr className="border-b">
                  <th className="text-left text-xs font-medium text-muted-foreground">Date/Time</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">User</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Action</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Field</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Old</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">New</th>
                  <th className="text-left text-xs font-medium text-muted-foreground">Request</th>
                </tr></thead>
                <tbody>
                  {filtered.slice(0, 100).map(h => (
                    <tr key={h.id} className="border-b">
                      <td className="text-xs text-muted-foreground">{format(new Date(h.created_at), "dd MMM HH:mm")}</td>
                      <td className="text-xs">{h.changed_by?.full_name ?? "System"}</td>
                      <td className="text-xs capitalize">{h.change_type}</td>
                      <td className="text-xs text-muted-foreground">{h.field_name ?? "—"}</td>
                      <td className="text-xs truncate max-w-[100px]">{h.old_value ?? "—"}</td>
                      <td className="text-xs truncate max-w-[100px]">{h.new_value ?? "—"}</td>
                      <td className="text-xs font-mono">{h.request?.request_number ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
