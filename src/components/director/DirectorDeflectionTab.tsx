import DeflectionAnalytics from "@/components/deflection/DeflectionAnalytics";

interface DirectorDeflectionTabProps {
  workspaces: { id: string; short_name: string; colour: string }[];
  dateRange: { from: Date; to: Date };
}

export default function DirectorDeflectionTab({ workspaces, dateRange }: DirectorDeflectionTabProps) {
  // Find the IT workspace
  const itWs = workspaces.find(w => w.short_name === "IT");

  if (!itWs) {
    return (
      <div className="text-center py-12">
        <p className="text-sm text-muted-foreground">Deflection analytics are only available when the IT workspace is included in your filter.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold">Self-Service & Deflection — IT Workspace</h3>
        <p className="text-xs text-muted-foreground">Ticket deflection through AI assistance, troubleshooters, and self-service tools</p>
      </div>
      <DeflectionAnalytics workspaceId={itWs.id} dateFrom={dateRange.from} dateTo={dateRange.to} />
    </div>
  );
}
