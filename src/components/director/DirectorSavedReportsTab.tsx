import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play, Trash2, Share2 } from "lucide-react";
import { format } from "date-fns";
import { useToast } from "@/hooks/use-toast";

export default function DirectorSavedReportsTab() {
  const { profile } = useAuth();
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchReports = async () => {
    setLoading(true);
    const { data } = await supabase.from("saved_reports" as any)
      .select("*")
      .order("created_at", { ascending: false });
    setReports(data ?? []);
    setLoading(false);
  };

  useEffect(() => { fetchReports(); }, []);

  const deleteReport = async (id: string) => {
    await supabase.from("saved_reports" as any).delete().eq("id", id);
    toast({ title: "Report deleted" });
    fetchReports();
  };

  const toggleShare = async (id: string, current: boolean) => {
    await supabase.from("saved_reports" as any).update({ is_shared: !current }).eq("id", id);
    toast({ title: current ? "Report unshared" : "Report shared" });
    fetchReports();
  };

  const myReports = reports.filter(r => r.owner_id === profile?.id);
  const sharedReports = reports.filter(r => r.is_shared && r.owner_id !== profile?.id);

  if (loading) return <p className="text-sm text-muted-foreground py-4">Loading...</p>;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-sm font-semibold mb-2">My Saved Reports</h2>
        {myReports.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4">No saved reports yet. Use "Save Config" to save your current filter setup.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {myReports.map(r => (
              <Card key={r.id}>
                <CardContent className="p-3 space-y-2">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-xs font-semibold">{r.name}</p>
                      {r.description && <p className="text-[10px] text-muted-foreground">{r.description}</p>}
                    </div>
                    <Badge variant="outline" className="text-[9px]">{r.report_type}</Badge>
                  </div>
                  {r.is_shared && <Badge variant="secondary" className="text-[9px]">Shared</Badge>}
                  <p className="text-[10px] text-muted-foreground">
                    {r.last_run_at ? `Last run: ${format(new Date(r.last_run_at), "dd MMM yyyy")}` : "Never run"}
                  </p>
                  <div className="flex items-center gap-1">
                    <Button size="sm" variant="outline" className="h-6 text-[10px] px-2"><Play className="h-3 w-3 mr-0.5" /> Run</Button>
                    <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2" onClick={() => toggleShare(r.id, r.is_shared)}>
                      <Share2 className="h-3 w-3" />
                    </Button>
                    <Button size="sm" variant="ghost" className="h-6 text-[10px] px-2 text-destructive" onClick={() => deleteReport(r.id)}>
                      <Trash2 className="h-3 w-3" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {sharedReports.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold mb-2">Shared Reports</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sharedReports.map(r => (
              <Card key={r.id}>
                <CardContent className="p-3 space-y-2">
                  <p className="text-xs font-semibold">{r.name}</p>
                  {r.description && <p className="text-[10px] text-muted-foreground">{r.description}</p>}
                  <Badge variant="outline" className="text-[9px]">{r.report_type}</Badge>
                  <Button size="sm" variant="outline" className="h-6 text-[10px] px-2"><Play className="h-3 w-3 mr-0.5" /> Run</Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
