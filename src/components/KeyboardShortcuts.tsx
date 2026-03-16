import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";

const SHORTCUTS = [
  { keys: ["⌘", "K"], label: "Open global search" },
  { keys: ["/"], label: "Open global search" },
  { keys: ["N"], label: "Create new request (on request list)" },
  { keys: ["Esc"], label: "Close modal or drawer" },
  { keys: ["Shift", "?"], label: "Show keyboard shortcuts" },
];

export function KeyboardShortcuts({
  onSearchOpen,
}: {
  onSearchOpen: () => void;
}) {
  const [showHelp, setShowHelp] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const isInput = target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        onSearchOpen();
        return;
      }

      if (isInput) return;

      if (e.key === "/") {
        e.preventDefault();
        onSearchOpen();
        return;
      }

      if (e.key === "?" && e.shiftKey) {
        e.preventDefault();
        setShowHelp(true);
        return;
      }

      if (e.key === "n" || e.key === "N") {
        if (location.pathname === "/agent/requests") {
          e.preventDefault();
          navigate("/agent/requests/new");
        }
      }
    };

    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onSearchOpen, navigate, location.pathname]);

  return (
    <Dialog open={showHelp} onOpenChange={setShowHelp}>
      <DialogContent className="max-w-sm" aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Keyboard Shortcuts</DialogTitle>
        </DialogHeader>
        <Table>
          <TableBody>
            {SHORTCUTS.map((s) => (
              <TableRow key={s.label}>
                <TableCell className="py-2">
                  <div className="flex gap-1">
                    {s.keys.map((k) => (
                      <kbd
                        key={k}
                        className="px-1.5 py-0.5 rounded bg-muted border text-xs font-mono"
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </TableCell>
                <TableCell className="py-2 text-sm">{s.label}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DialogContent>
    </Dialog>
  );
}
