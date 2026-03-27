import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Monitor, Users, Scale, Landmark, Wallet, Search, ArrowLeft, Clock } from "lucide-react";

const WS_ICONS: Record<string, typeof Monitor> = {
  monitor: Monitor, users: Users, scale: Scale, landmark: Landmark, wallet: Wallet,
};

interface Workspace {
  id: string; slug: string; name: string; short_name: string; colour: string; icon: string | null; description: string | null;
}

interface CatalogueGroup {
  id: string; name: string; icon: string | null; colour: string | null;
  services: CatalogueService[];
}

interface CatalogueService {
  id: string; name: string; short_description: string | null; icon: string | null;
  group_id: string; default_priority: string | null;
  sla_policy_id: string | null;
  restricted_to_departments: string[] | null;
}

interface SLAPolicy {
  id: string;
  response_medium: number | null;
  resolution_medium: number | null;
}

function formatMinutes(mins: number | null): string {
  if (!mins) return "";
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

export default function WorkspaceCataloguePage() {
  const { workspaceSlug } = useParams<{ workspaceSlug: string }>();
  const navigate = useNavigate();
  const { profile } = useAuth();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [groups, setGroups] = useState<CatalogueGroup[]>([]);
  const [slaMap, setSlaMap] = useState<Record<string, SLAPolicy>>({});
  const [searchQuery, setSearchQuery] = useState("");
  const [accessDenied, setAccessDenied] = useState(false);

  useEffect(() => {
    if (!workspaceSlug) return;

    supabase
      .from("workspaces")
      .select("id, slug, name, short_name, colour, icon, description")
      .eq("slug", workspaceSlug)
      .single()
      .then(({ data }) => {
        if (data) {
          setWorkspace(data);

          // Check staff workspace access (non-super-admin, non-agent)
          if (profile?.platform_role !== "super_admin") {
            supabase
              .from("staff_workspace_access")
              .select("workspace_id")
              .eq("profile_id", profile?.id ?? "")
              .then(({ data: accessData }) => {
                if (accessData && accessData.length > 0) {
                  const allowed = accessData.map(r => r.workspace_id);
                  if (!allowed.includes(data.id)) {
                    setAccessDenied(true);
                    return;
                  }
                }
              });
          }

          // Fetch groups + services
          supabase
            .from("catalogue_groups")
            .select("id, name, icon, colour")
            .eq("workspace_id", data.id)
            .eq("is_active", true)
            .eq("is_visible_to_staff", true)
            .order("sort_order")
            .then(({ data: gData }) => {
              if (!gData) return;
              supabase
                .from("catalogue_services")
                .select("id, name, short_description, icon, group_id, default_priority, sla_policy_id, restricted_to_departments")
                .eq("workspace_id", data.id)
                .eq("is_active", true)
                .eq("is_visible_to_staff", true)
                .order("sort_order")
                .then(({ data: sData }) => {
                  if (!sData) return;
                  // Filter by department restriction
                  const filtered = sData.filter(s => {
                    if (!s.restricted_to_departments || s.restricted_to_departments.length === 0) return true;
                    return profile?.department_id && s.restricted_to_departments.includes(profile.department_id);
                  });
                  const gMap: Record<string, CatalogueService[]> = {};
                  filtered.forEach(s => {
                    if (!gMap[s.group_id]) gMap[s.group_id] = [];
                    gMap[s.group_id].push(s as CatalogueService);
                  });
                  setGroups(
                    gData
                      .filter(g => gMap[g.id]?.length > 0)
                      .map(g => ({ ...g, services: gMap[g.id] || [] })) as CatalogueGroup[]
                  );
                });
            });

          // Fetch SLAs
          supabase
            .from("sla_policies")
            .select("id, response_medium, resolution_medium")
            .eq("workspace_id", data.id)
            .then(({ data: slaData }) => {
              if (slaData) {
                const m: Record<string, SLAPolicy> = {};
                slaData.forEach(s => { m[s.id] = s; });
                setSlaMap(m);
              }
            });
        }
      });
  }, [workspaceSlug, profile?.department_id]);

  const filteredGroups = searchQuery
    ? groups.map(g => ({
        ...g,
        services: g.services.filter(s =>
          s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.short_description?.toLowerCase().includes(searchQuery.toLowerCase())
        ),
      })).filter(g => g.services.length > 0)
    : groups;

  if (accessDenied) {
    navigate("/portal");
    return null;
  }

  if (!workspace) return null;

  const Icon = WS_ICONS[workspace.icon ?? ""] ?? Monitor;

  return (
    <div className="max-w-5xl mx-auto space-y-4 md:space-y-6">
      {/* Header */}
      <div className="flex items-start gap-3">
        <Button variant="ghost" size="icon" className="mt-0.5 h-8 w-8 md:h-10 md:w-10" onClick={() => navigate("/portal")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div
          className="h-10 w-10 md:h-12 md:w-12 rounded-xl flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: `${workspace.colour}15` }}
        >
          <Icon className="h-5 w-5 md:h-6 md:w-6" style={{ color: workspace.colour }} />
        </div>
        <div className="min-w-0">
          <h1 className="text-base md:text-lg font-semibold">{workspace.name}</h1>
          <p className="text-xs md:text-sm text-muted-foreground line-clamp-2 md:line-clamp-none">{workspace.description ?? `Browse and request ${workspace.short_name} services`}</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder={`Search ${workspace.short_name} services...`}
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          className="pl-9 h-10 bg-card"
        />
      </div>

      {/* Catalogue Groups */}
      {filteredGroups.map(group => (
        <div key={group.id}>
          <h2 className="text-sm font-semibold mb-3 flex items-center gap-2">
            <div
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: group.colour || workspace.colour }}
            />
            {group.name}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {group.services.map(service => {
              const sla = service.sla_policy_id ? slaMap[service.sla_policy_id] : null;
              return (
                <Card
                  key={service.id}
                  className="cursor-pointer hover:shadow-md transition-all group border"
                  onClick={() => navigate(`/portal/${workspaceSlug}/${service.id}/new`)}
                >
                  <CardContent className="p-4">
                    <p className="text-sm font-medium group-hover:text-primary transition-colors">{service.name}</p>
                    {service.short_description && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{service.short_description}</p>
                    )}
                    {sla && (
                      <div className="flex items-center gap-1 mt-2 text-2xs text-muted-foreground">
                        <Clock className="h-3 w-3" />
                        <span>Response: {formatMinutes(sla.response_medium)} · Resolve: {formatMinutes(sla.resolution_medium)}</span>
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ))}

      {filteredGroups.length === 0 && (
        <div className="text-center py-12">
          <p className="text-sm text-muted-foreground">No services found{searchQuery ? ` for "${searchQuery}"` : ""}.</p>
        </div>
      )}
    </div>
  );
}
