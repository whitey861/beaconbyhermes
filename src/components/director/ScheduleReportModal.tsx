import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AlertTriangle } from "lucide-react";

interface Props { open: boolean; onClose: () => void; }

export default function ScheduleReportModal({ open, onClose }: Props) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle className="text-sm">Schedule Report</DialogTitle></DialogHeader>
        <div className="space-y-3 text-center py-4">
          <AlertTriangle className="h-8 w-8 mx-auto text-muted-foreground" />
          <p className="text-xs text-muted-foreground">
            Scheduled reports will be sent as a PDF attachment. Email delivery requires outgoing email to be configured in Admin &gt; Email Settings.
          </p>
          <p className="text-xs text-muted-foreground">
            Save a report configuration first, then set up scheduling from the Saved Reports tab.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
