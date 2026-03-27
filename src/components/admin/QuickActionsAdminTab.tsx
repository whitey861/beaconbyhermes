import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { toast } from "sonner";
import {
  Plus, GripVertical, Pencil, Trash2, ChevronUp, ChevronDown, AlertTriangle,
  Key, Monitor, Wallet, Calendar, FileText, Landmark, Shield, HardDrive,
  Mail, Phone, Clock, Search, Settings, Users, BookOpen, Zap, LifeBuoy,
  AlertCircle, CheckCircle, Star, Heart, Bell, Eye, Lock, Unlock, Globe,
  Briefcase, Building2, MapPin, Tag, Wrench, Server, Wifi, Printer,
  MessageSquare, HelpCircle, ArrowRight, ExternalLink, Download, Upload,
  RefreshCw, Layers, GitBranch, Bug, Megaphone, DollarSign, CreditCard,
  Receipt, Calculator, Scale, Gavel, FileCheck, FolderOpen, Archive,
  Clipboard, ListChecks, UserCheck, UserPlus, Coffee, Headphones,
  type LucideIcon
} from "lucide-react";
import { WORKSPACE_THEMES, PLATFORM_THEME } from "@/lib/workspaceThemes";

const ICON_MAP: Record<string, LucideIcon> = {
  "key-round": Key, key: Key, monitor: Monitor, wallet: Wallet, calendar: Calendar,
  "file-text": FileText, landmark: Landmark, shield: Shield, "hard-drive": HardDrive,
  mail: Mail, phone: Phone, clock: Clock, search: Search, settings: Settings,
  users: Users, "book-open": BookOpen, zap: Zap, "life-buoy": LifeBuoy,
  "alert-circle": AlertCircle, "check-circle": CheckCircle, star: Star, heart: Heart,
  bell: Bell, eye: Eye, lock: Lock, unlock: Unlock, globe: Globe,
  briefcase: Briefcase, building: Building2, "map-pin": MapPin, tag: Tag,
  wrench: Wrench, server: Server, wifi: Wifi, printer: Printer,
  "message-square": MessageSquare, "help-circle": HelpCircle, "arrow-right": ArrowRight,
  "external-link": ExternalLink, download: Download, upload: Upload,
  "refresh-cw": RefreshCw, layers: Layers, "git-branch": GitBranch, bug: Bug,
  megaphone: Megaphone, "dollar-sign": DollarSign, "credit-card": CreditCard,
  receipt: Receipt, calculator: Calculator, scale: Scale, gavel: Gavel,
  "file-check": FileCheck, "folder-open": FolderOpen, archive: Archive,
  clipboard: Clipboard, "list-checks": ListChecks, "user-check": UserCheck,
  "user-plus": UserPlus, coffee: Coffee, headphones: Headphones,
  "alert-triangle": AlertTriangle,
};

const CURATED_ICONS = [
  "key-round", "monitor", "wallet", "calendar", "file-text", "landmark",
  "shield", "hard-drive", "mail", "phone", "clock", "search",
  "settings", "users", "book-open", "zap", "life-buoy", "alert-circle",
  "check-circle", "star", "heart", "bell", "wrench", "server",
  "wifi", "printer", "message-square", "help-circle", "globe", "briefcase",
  "building", "map-pin", "tag", "download", "upload", "layers",
  "dollar-sign", "credit-card", "receipt", "calculator", "scale", "gavel",
  "file-check", "folder-open", "clipboard", "list-checks", "user-check",
  "coffee", "headphones", "alert-triangle", "megaphone", "bug",
  "git-branch", "lock", "unlock", "eye", "external-link", "refresh-cw",
  "archive", "user-plus",
];

const BADGE_COLOURS = [
  { label: "Grey", value: "#6B7280" },
  { label: "Blue", value: "#3B82F6" },
  { label: "Green", value: "#10B981" },
  { label: "Amber", value: "#F59E0B" },
  { label: "Red", value: "#EF4444" },
  { label: "Purple", value: "#8B5CF6" },
];

interface QuickAction {
  id: string;
  workspace_id: string | null;
  label: string;
  description: string | null;
  icon: string;
  action_type: string;
  target_service_id: string | null;
  target_workspace_slug: string | null;
  target_kb_article_id: string | null;
  target_url: string | null;
  open_in_new_tab: boolean;
  is_active: boolean;
  restricted_to_department_ids: string[];
  badge_text: string | null;
  badge_colour: string | null;
  sort_order: number;
  workspace?: { id: string; slug: string; short_name: string; colour: string; is_active: boolean } | null;
}

interface Workspace {
  id: string;
  slug: string;
  name: string;
  short_name: string;
  colour: string;
  is_active: boolean;
}

interface QuickActionsAdminTabProps {
  scopeWorkspaceId?: string; // If set, scoped to this workspace only
}

const emptyAction = {
  label: "",
  description: "",
  icon: "zap",
  action_type: "workspace_portal",
  workspace_id: null as string | null,
  target_service_id: null as string | null,
  target_workspace_slug: null as string | null,
  target_kb_article_id: null as string | null,
  target_url: null as string | null,
  open_in_new_tab: false,
  is_active: true,
  restricted_to_department_ids: [] as string[],
  badge_text: "",
  badge_colour: "#6B7280",
};

export default function QuickActionsAdminTab({ scopeWorkspaceId }: QuickActionsAdminTabProps) {
  const { profile, isSuperAdmin } = useAuth();
  const [actions, setActions] = useState<QuickAction[]>([]);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [departments, setDepartments] = useState<{ id: string; name: string }[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingAction, setEditingAction] = useState<QuickAction | null>(null);
  const [form, setForm] = useState({ ...emptyAction });
  const [deleteTarget, setDeleteTarget] = useState<QuickAction | null>(null);
  const [filterWs, setFilterWs] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [iconSearch, setIconSearch] = useState("");
  const [showAllIcons, setShowAllIcons] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [catalogueServices, setCatalogueServices] = useState<{ id: string; name: string; group_name: string }[]>([]);
  const [kbArticles, setKBArticles] = useState<{ id: string; title: string }[]>([]);

  useEffect(() => {
    setIsMobile(window.innerWidth < 768);
    const handler = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", handler);
    return () => window.removeEventListener("resize", handler);
  }, []);

  const fetchActions = useCallback(async () => {
    let q = supabase
      .from("portal_quick_actions")
      .select("*, workspace:workspace_id(id, slug, short_name, colour, is_active)")
      .order("sort_order");
    if (scopeWorkspaceId) q = q.eq("workspace_id", scopeWorkspaceId);
    const { data } = await q;
    if (data) setActions(data as any);
  }, [scopeWorkspaceId]);

  useEffect(() => {
    fetchActions();
    supabase.from("workspaces").select("id, slug, name, short_name, colour, is_active").eq("is_active", true).order("sort_order")
      .then(({ data }) => { if (data) setWorkspaces(data); });
    supabase.from("org_departments").select("id, name").eq("is_active", true).order("name")
      .then(({ data }) => { if (data) setDepartments(data); });
  }, [fetchActions]);

  const fetchTargetOptions = useCallback(async (wsId: string | null) => {
    if (wsId) {
      const [svc, kb] = await Promise.all([
        supabase.from("catalogue_services").select("id, name, catalogue_groups!inner(name)").eq("workspace_id", wsId).eq("is_active", true).order("name"),
        supabase.from("kb_articles").select("id, title").eq("workspace_id", wsId).eq("status", "published").order("title"),
      ]);
      setCatalogueServices((svc.data ?? []).map((s: any) => ({ id: s.id, name: s.name, group_name: s.catalogue_groups?.name ?? "" })));
      setKBArticles(kb.data ?? []);
    } else {
      setCatalogueServices([]);
      const { data } = await supabase.from("kb_articles").select("id, title").eq("status", "published").order("title").limit(50);
      setKBArticles(data ?? []);
    }
  }, []);

  const openCreate = () => {
    setEditingAction(null);
    const wsId = scopeWorkspaceId ?? null;
    const ws = workspaces.find(w => w.id === wsId);
    setForm({ ...emptyAction, workspace_id: wsId, target_workspace_slug: ws?.slug ?? null });
    fetchTargetOptions(wsId);
    setDrawerOpen(true);
  };

  const openEdit = (action: QuickAction) => {
    setEditingAction(action);
    setForm({
      label: action.label,
      description: action.description ?? "",
      icon: action.icon,
      action_type: action.action_type,
      workspace_id: action.workspace_id,
      target_service_id: action.target_service_id,
      target_workspace_slug: action.target_workspace_slug,
      target_kb_article_id: action.target_kb_article_id,
      target_url: action.target_url,
      open_in_new_tab: action.open_in_new_tab ?? false,
      is_active: action.is_active,
      restricted_to_department_ids: action.restricted_to_department_ids ?? [],
      badge_text: action.badge_text ?? "",
      badge_colour: action.badge_colour ?? "#6B7280",
    });
    fetchTargetOptions(action.workspace_id);
    setDrawerOpen(true);
  };

  const saveAction = async (active?: boolean) => {
    const isActive = active ?? form.is_active;
    const payload: any = {
      label: form.label.trim(),
      description: form.description?.trim() || null,
      icon: form.icon,
      action_type: form.action_type,
      workspace_id: form.workspace_id || null,
      target_service_id: form.action_type === "catalogue_service" ? form.target_service_id : null,
      target_workspace_slug: form.action_type === "workspace_portal" ? (form.target_workspace_slug || workspaces.find(w => w.id === form.workspace_id)?.slug || null) : null,
      target_kb_article_id: form.action_type === "kb_article" ? form.target_kb_article_id : null,
      target_url: form.action_type === "external_url" ? form.target_url : null,
      open_in_new_tab: form.open_in_new_tab,
      is_active: isActive,
      restricted_to_department_ids: form.restricted_to_department_ids,
      badge_text: form.badge_text?.trim() || null,
      badge_colour: form.badge_colour,
      updated_at: new Date().toISOString(),
    };

    if (!payload.label) { toast.error("Label is required"); return; }

    if (editingAction) {
      const { error } = await supabase.from("portal_quick_actions").update(payload).eq("id", editingAction.id);
      if (error) { toast.error(error.message); return; }
      toast.success("Quick action updated");
    } else {
      payload.sort_order = actions.length + 1;
      payload.created_by = profile?.id;
      const { error } = await supabase.from("portal_quick_actions").insert(payload);
      if (error) { toast.error(error.message); return; }
      toast.success("Quick action created");
    }
    setDrawerOpen(false);
    fetchActions();
  };

  const toggleActive = async (action: QuickAction) => {
    await supabase.from("portal_quick_actions").update({ is_active: !action.is_active, updated_at: new Date().toISOString() }).eq("id", action.id);
    fetchActions();
  };

  const deleteAction = async () => {
    if (!deleteTarget) return;
    await supabase.from("portal_quick_actions").delete().eq("id", deleteTarget.id);
    setDeleteTarget(null);
    toast.success("Quick action deleted");
    fetchActions();
  };

  const moveAction = async (index: number, direction: "up" | "down") => {
    const items = [...filteredActions];
    const swapIdx = direction === "up" ? index - 1 : index + 1;
    if (swapIdx < 0 || swapIdx >= items.length) return;
    [items[index], items[swapIdx]] = [items[swapIdx], items[index]];
    const updates = items.map((a, i) => ({ id: a.id, sort_order: i + 1 }));
    for (const u of updates) {
      await supabase.from("portal_quick_actions").update({ sort_order: u.sort_order }).eq("id", u.id);
    }
    fetchActions();
  };

  const getWsTheme = (slug?: string | null) => {
    if (!slug) return PLATFORM_THEME;
    return WORKSPACE_THEMES[slug] ?? PLATFORM_THEME;
  };

  const filteredActions = actions.filter(a => {
    if (filterWs !== "all") {
      if (filterWs === "platform") { if (a.workspace_id) return false; }
      else { if (a.workspace?.slug !== filterWs) return false; }
    }
    if (filterStatus === "active" && !a.is_active) return false;
    if (filterStatus === "inactive" && a.is_active) return false;
    return true;
  });

  const visibleForPortal = actions.filter(a => a.is_active && (!a.workspace || a.workspace.is_active));
  const hiddenByWs = actions.filter(a => a.is_active && a.workspace && !a.workspace.is_active);

  const IconComponent = ICON_MAP[form.icon] ?? Zap;
  const formWs = workspaces.find(w => w.id === form.workspace_id);
  const formTheme = getWsTheme(formWs?.slug);

  const iconList = showAllIcons ? Object.keys(ICON_MAP) : CURATED_ICONS;
  const filteredIcons = iconSearch
    ? iconList.filter(name => name.includes(iconSearch.toLowerCase()))
    : iconList;

  return (
    <div className="space-y-6">
      {/* Live Portal Preview */}
      <Card>
        <CardContent className="p-4">
          <p className="text-xs font-medium text-muted-foreground mb-3">Live preview — what staff see right now</p>
          {hiddenByWs.length > 0 && (
            <div className="flex items-center gap-2 mb-3 px-3 py-2 rounded-md bg-amber-50 border border-amber-200 text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              <span className="text-xs">{hiddenByWs.length} quick action(s) hidden — their workspace is inactive.</span>
            </div>
          )}
          {visibleForPortal.length > 0 ? (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {visibleForPortal.map(a => {
                const wsTheme = getWsTheme(a.workspace?.slug);
                const Icon = ICON_MAP[a.icon] ?? Zap;
                return (
                  <div
                    key={a.id}
                    className="relative flex items-center gap-2 px-3 py-2 rounded-lg border bg-card text-center whitespace-nowrap flex-shrink-0 min-h-[40px]"
                    style={{ borderLeftColor: wsTheme.primary, borderLeftWidth: 3 }}
                  >
                    <Icon className="h-4 w-4 flex-shrink-0" style={{ color: wsTheme.primary }} />
                    <div className="text-left">
                      <span className="text-xs font-medium leading-tight">{a.label}</span>
                      {a.description && <p className="text-2xs text-muted-foreground leading-tight hidden md:block">{a.description}</p>}
                    </div>
                    {a.badge_text && (
                      <span className="absolute -top-1.5 -right-1.5 text-2xs px-1.5 py-0.5 rounded-full text-white font-medium" style={{ backgroundColor: a.badge_colour ?? "#6B7280" }}>
                        {a.badge_text}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground italic">No active quick actions to display.</p>
          )}
        </CardContent>
      </Card>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <Select value={filterWs} onValueChange={setFilterWs}>
          <SelectTrigger className="w-[160px] h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Workspaces</SelectItem>
            <SelectItem value="platform">Platform</SelectItem>
            {workspaces.map(w => <SelectItem key={w.slug} value={w.slug}>{w.short_name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="inactive">Inactive</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex-1" />
        <Button size="sm" onClick={openCreate} className="gap-1.5">
          <Plus className="h-3.5 w-3.5" /> Add Quick Action
        </Button>
      </div>

      {isMobile && (
        <p className="text-2xs text-muted-foreground">For drag-and-drop reordering, use a desktop browser.</p>
      )}

      {/* Action List */}
      <div className="border rounded-lg divide-y bg-card">
        {filteredActions.length === 0 && (
          <div className="p-6 text-center text-sm text-muted-foreground">No quick actions found.</div>
        )}
        {filteredActions.map((action, idx) => {
          const wsTheme = getWsTheme(action.workspace?.slug);
          const Icon = ICON_MAP[action.icon] ?? Zap;
          const isWsInactive = action.workspace && !action.workspace.is_active;
          return (
            <div
              key={action.id}
              className="flex items-center gap-2 px-3 py-2.5 group transition-opacity"
              style={{ opacity: isWsInactive ? 0.65 : 1 }}
            >
              {!isMobile && <GripVertical className="h-4 w-4 text-muted-foreground/30 opacity-0 group-hover:opacity-100 cursor-grab flex-shrink-0" />}
              {isMobile && (
                <div className="flex flex-col gap-0.5 flex-shrink-0">
                  <button onClick={() => moveAction(idx, "up")} disabled={idx === 0} className="p-0.5 hover:bg-muted rounded disabled:opacity-30"><ChevronUp className="h-3 w-3" /></button>
                  <button onClick={() => moveAction(idx, "down")} disabled={idx === filteredActions.length - 1} className="p-0.5 hover:bg-muted rounded disabled:opacity-30"><ChevronDown className="h-3 w-3" /></button>
                </div>
              )}
              <div className="h-2.5 w-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: action.workspace ? wsTheme.primary : "#9CA3AF" }} />
              <Icon className="h-4 w-4 flex-shrink-0" style={{ color: wsTheme.primary }} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{action.label}</p>
                {action.description && <p className="text-2xs text-muted-foreground truncate">{action.description}</p>}
              </div>
              <Badge variant="secondary" className="text-2xs flex-shrink-0" style={{ color: wsTheme.primary, backgroundColor: `${wsTheme.primary}15` }}>
                {action.workspace?.short_name ?? "Platform"}
                {isWsInactive && <span className="ml-1 text-amber-600">— INACTIVE</span>}
              </Badge>
              <Switch checked={action.is_active} onCheckedChange={() => toggleActive(action)} className="flex-shrink-0" />
              <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0" onClick={() => openEdit(action)}><Pencil className="h-3.5 w-3.5" /></Button>
              <Button variant="ghost" size="icon" className="h-7 w-7 flex-shrink-0 text-destructive hover:text-destructive" onClick={() => setDeleteTarget(action)}><Trash2 className="h-3.5 w-3.5" /></Button>
            </div>
          );
        })}
      </div>

      {/* Delete Confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete '{deleteTarget?.label}'?</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">This cannot be undone.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={deleteAction}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create / Edit Drawer */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent className="w-full sm:max-w-[520px] overflow-y-auto">
          <SheetHeader>
            <SheetTitle>{editingAction ? "Edit Quick Action" : "New Quick Action"}</SheetTitle>
          </SheetHeader>
          <div className="mt-4 space-y-5">
            {/* Live preview */}
            <Card>
              <CardContent className="p-3">
                <p className="text-2xs text-muted-foreground mb-2">Preview</p>
                <div
                  className="relative flex items-center gap-2 px-3 py-2 rounded-lg border bg-card whitespace-nowrap"
                  style={{ borderLeftColor: formTheme.primary, borderLeftWidth: 3 }}
                >
                  <IconComponent className="h-5 w-5 flex-shrink-0" style={{ color: formTheme.primary }} />
                  <div className="text-left">
                    <span className="text-sm font-medium leading-tight">{form.label || "Label"}</span>
                    {form.description && <p className="text-xs text-muted-foreground leading-tight">{form.description}</p>}
                  </div>
                  {form.badge_text && (
                    <span className="absolute -top-1.5 -right-1.5 text-2xs px-1.5 py-0.5 rounded-full text-white font-medium" style={{ backgroundColor: form.badge_colour ?? "#6B7280" }}>
                      {form.badge_text}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Label */}
            <div>
              <Label>Label <span className="text-destructive">*</span></Label>
              <Input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value.slice(0, 24) }))} placeholder="e.g. Password Reset" maxLength={24} />
              <p className="text-2xs text-muted-foreground mt-0.5">{form.label.length}/24</p>
            </div>

            {/* Description */}
            <div>
              <Label>Description</Label>
              <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value.slice(0, 60) }))} placeholder="Short subtitle" maxLength={60} />
              <p className="text-2xs text-muted-foreground mt-0.5">{(form.description ?? "").length}/60</p>
            </div>

            {/* Icon Picker */}
            <div>
              <Label>Icon <span className="text-destructive">*</span></Label>
              <div className="flex items-center gap-2 mb-2">
                <div className="h-8 w-8 rounded-lg flex items-center justify-center" style={{ backgroundColor: formTheme.light }}>
                  <IconComponent className="h-5 w-5" style={{ color: formTheme.primary }} />
                </div>
                <span className="text-xs text-muted-foreground">{form.icon}</span>
              </div>
              <Input placeholder="Search icons..." value={iconSearch} onChange={e => setIconSearch(e.target.value)} className="h-8 text-xs mb-2" />
              <div className="grid grid-cols-8 gap-1 max-h-40 overflow-y-auto border rounded-md p-2">
                {filteredIcons.map(name => {
                  const Ic = ICON_MAP[name];
                  if (!Ic) return null;
                  return (
                    <button
                      key={name}
                      className={`h-8 w-8 rounded flex items-center justify-center hover:bg-muted transition-colors ${form.icon === name ? "ring-2 ring-primary bg-muted" : ""}`}
                      onClick={() => setForm(f => ({ ...f, icon: name }))}
                      title={name}
                    >
                      <Ic className="h-4 w-4" style={{ color: form.icon === name ? formTheme.primary : undefined }} />
                    </button>
                  );
                })}
              </div>
              {!showAllIcons && (
                <button className="text-2xs text-primary hover:underline mt-1" onClick={() => setShowAllIcons(true)}>Show all icons</button>
              )}
              {showAllIcons && (
                <button className="text-2xs text-primary hover:underline mt-1" onClick={() => setShowAllIcons(false)}>Show curated icons</button>
              )}
            </div>

            {/* Workspace */}
            <div>
              <Label>Workspace <span className="text-destructive">*</span></Label>
              {scopeWorkspaceId ? (
                <p className="text-sm">{workspaces.find(w => w.id === scopeWorkspaceId)?.name ?? "This workspace"}</p>
              ) : (
                <Select
                  value={form.workspace_id ?? "platform"}
                  onValueChange={val => {
                    const wsId = val === "platform" ? null : val;
                    const ws = workspaces.find(w => w.id === wsId);
                    setForm(f => ({ ...f, workspace_id: wsId, target_workspace_slug: ws?.slug ?? null, target_service_id: null, target_kb_article_id: null }));
                    fetchTargetOptions(wsId);
                  }}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="platform">Platform (no workspace)</SelectItem>
                    {workspaces.map(w => (
                      <SelectItem key={w.id} value={w.id}>
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-2 rounded-full inline-block" style={{ backgroundColor: WORKSPACE_THEMES[w.slug]?.primary ?? w.colour }} />
                          {w.name}
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Action Type */}
            <div>
              <Label>Action Type <span className="text-destructive">*</span></Label>
              <div className="space-y-2 mt-1">
                {[
                  { value: "catalogue_service", label: "Link to a catalogue service", desc: "Takes staff directly to a request submission form." },
                  { value: "workspace_portal", label: "Link to a workspace catalogue", desc: "Takes staff to browse all services." },
                  { value: "kb_article", label: "Link to a knowledge base article", desc: "Takes staff directly to a help article." },
                  { value: "external_url", label: "External URL", desc: "Opens any URL." },
                ].map(opt => (
                  <label key={opt.value} className={`flex items-start gap-2 p-2 rounded-md border cursor-pointer transition-colors ${form.action_type === opt.value ? "border-primary bg-primary/5" : "hover:bg-muted/50"}`}>
                    <input type="radio" name="action_type" value={opt.value} checked={form.action_type === opt.value}
                      onChange={() => setForm(f => ({ ...f, action_type: opt.value }))} className="mt-0.5" />
                    <div>
                      <p className="text-sm font-medium">{opt.label}</p>
                      <p className="text-2xs text-muted-foreground">{opt.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Target fields */}
            {form.action_type === "catalogue_service" && (
              <div>
                <Label>Target Service</Label>
                <Select value={form.target_service_id ?? "none"} onValueChange={val => setForm(f => ({ ...f, target_service_id: val === "none" ? null : val }))}>
                  <SelectTrigger><SelectValue placeholder="Select service..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Not linked yet (fallback to catalogue)</SelectItem>
                    {catalogueServices.map(s => (
                      <SelectItem key={s.id} value={s.id}>{s.name} ({s.group_name})</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {form.action_type === "workspace_portal" && form.workspace_id && (
              <p className="text-xs text-muted-foreground px-1">Clicking will take staff to the <strong>{formWs?.name}</strong> service catalogue.</p>
            )}

            {form.action_type === "kb_article" && (
              <div>
                <Label>Target Article</Label>
                <Select value={form.target_kb_article_id ?? "none"} onValueChange={val => setForm(f => ({ ...f, target_kb_article_id: val === "none" ? null : val }))}>
                  <SelectTrigger><SelectValue placeholder="Select article..." /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">— Select an article</SelectItem>
                    {kbArticles.map(a => (
                      <SelectItem key={a.id} value={a.id}>{a.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {form.action_type === "external_url" && (
              <div className="space-y-2">
                <div>
                  <Label>URL</Label>
                  <Input value={form.target_url ?? ""} onChange={e => setForm(f => ({ ...f, target_url: e.target.value }))} placeholder="https://..." />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox checked={form.open_in_new_tab} onCheckedChange={v => setForm(f => ({ ...f, open_in_new_tab: !!v }))} />
                  Open in new tab
                </label>
              </div>
            )}

            {/* Badge */}
            <div>
              <Label>Badge (optional)</Label>
              <div className="flex items-center gap-2">
                <Input value={form.badge_text ?? ""} onChange={e => setForm(f => ({ ...f, badge_text: e.target.value.slice(0, 12) }))} placeholder="e.g. New" maxLength={12} className="w-32" />
                <div className="flex gap-1">
                  {BADGE_COLOURS.map(c => (
                    <button
                      key={c.value}
                      className={`h-5 w-5 rounded-full border-2 transition-all ${form.badge_colour === c.value ? "border-foreground scale-110" : "border-transparent"}`}
                      style={{ backgroundColor: c.value }}
                      onClick={() => setForm(f => ({ ...f, badge_colour: c.value }))}
                      title={c.label}
                    />
                  ))}
                </div>
              </div>
            </div>

            {/* Department restrictions */}
            <div>
              <Label>Restrict to departments (optional)</Label>
              <p className="text-2xs text-muted-foreground mb-1">Empty = visible to all staff</p>
              <div className="max-h-32 overflow-y-auto border rounded-md p-2 space-y-1">
                {departments.map(d => (
                  <label key={d.id} className="flex items-center gap-2 text-sm">
                    <Checkbox
                      checked={form.restricted_to_department_ids.includes(d.id)}
                      onCheckedChange={checked => {
                        setForm(f => ({
                          ...f,
                          restricted_to_department_ids: checked
                            ? [...f.restricted_to_department_ids, d.id]
                            : f.restricted_to_department_ids.filter(x => x !== d.id)
                        }));
                      }}
                    />
                    {d.name}
                  </label>
                ))}
              </div>
            </div>

            {/* Active toggle */}
            <label className="flex items-center gap-2">
              <Switch checked={form.is_active} onCheckedChange={v => setForm(f => ({ ...f, is_active: v }))} />
              <span className="text-sm">Active</span>
            </label>

            {/* Actions */}
            <div className="flex gap-2 pt-2 border-t">
              <Button onClick={() => saveAction()} className="flex-1">Save</Button>
              {!editingAction && (
                <Button variant="outline" onClick={() => saveAction(false)}>Save as inactive</Button>
              )}
              <Button variant="ghost" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            </div>
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
