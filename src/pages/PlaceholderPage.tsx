import { useLocation } from "react-router-dom";
import { Construction } from "lucide-react";

export default function PlaceholderPage() {
  const location = useLocation();
  const title = location.pathname
    .split("/")
    .filter(Boolean)
    .map(s => s.charAt(0).toUpperCase() + s.slice(1).replace(/-/g, " "))
    .join(" › ");

  return (
    <div className="flex flex-col items-center justify-center h-[60vh] text-center space-y-3">
      <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center">
        <Construction className="h-6 w-6 text-muted-foreground" />
      </div>
      <h2 className="text-lg font-semibold">{title || "Page"}</h2>
      <p className="text-sm text-muted-foreground max-w-md">
        This section is coming in the next phase. The navigation structure is ready and 
        this page will be built out with full functionality soon.
      </p>
    </div>
  );
}
