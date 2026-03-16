import { useEffect, useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Monitor, Users, Scale, Landmark, Wallet } from "lucide-react";

const ICONS: Record<string, typeof Monitor> = {
  monitor: Monitor, users: Users, scale: Scale, landmark: Landmark, wallet: Wallet,
};

interface Workspace {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  colour: string;
  icon: string | null;
  description: string | null;
}

export default function PortalPage() {
  const { profile } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);

  useEffect(() => {
    supabase
      .from("workspaces")
      .select("id, slug, name, short_name, colour, icon, description")
      .eq("is_active", true)
      .order("sort_order")
      .then(({ data }) => {
        if (data) setWorkspaces(data);
      });
  }, []);

  const firstName = profile?.full_name?.split(" ")[0] ?? "there";

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-lg font-semibold">Welcome back, {firstName}</h1>
        <p className="text-sm text-muted-foreground">
          Browse services or raise a request with any department.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {workspaces.map(ws => {
          const Icon = ICONS[ws.icon ?? ""] ?? Monitor;
          return (
            <Card
              key={ws.id}
              className="cursor-pointer hover:shadow-md transition-shadow border"
              style={{ borderTopColor: ws.colour, borderTopWidth: 3 }}
            >
              <CardHeader className="pb-2 flex-row items-center gap-3">
                <div
                  className="h-9 w-9 rounded-md flex items-center justify-center flex-shrink-0"
                  style={{ backgroundColor: `${ws.colour}15` }}
                >
                  <Icon className="h-4 w-4" style={{ color: ws.colour }} />
                </div>
                <div>
                  <CardTitle className="text-sm">{ws.name}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <p className="text-xs text-muted-foreground">
                  Browse {ws.short_name} services and submit requests
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
