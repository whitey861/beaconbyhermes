import { useEffect, useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, Search, Inbox, Download, HardDrive } from "lucide-react";
import { PaginationControls, paginate } from "@/components/PaginationControls";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-accent/10 text-accent",
  inactive: "bg-muted text-muted-foreground",
  retired: "bg-destructive/10 text-destructive",
  in_repair: "bg-warning/10 text-warning",
  disposed: "bg-muted text-muted-foreground",
};

export default function AssetListPage() {
  const navigate = useNavigate();
  const [assets, setAssets] = useState<any[]>([]);
  const [assetTypes, setAssetTypes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [filterType, setFilterType] = useState("all");
  const [page, setPage] = useState(0);

  useEffect(() => {
    Promise.all([
      supabase.from("assets").select("*, asset_type:asset_type_id(name, icon), assigned_to:assigned_to_id(full_name), department:org_department_id(name), location:location_id(name)").order("updated_at", { ascending: false }),
      supabase.from("asset_types").select("id, name").eq("is_active", true).order("name"),
    ]).then(([assetsRes, typesRes]) => {
      if (assetsRes.data) setAssets(assetsRes.data);
      if (typesRes.data) setAssetTypes(typesRes.data);
      setLoading(false);
    });
  }, []);

  const filtered = useMemo(() => {
    let result = assets;
    if (filterStatus !== "all") result = result.filter(a => a.status === filterStatus);
    if (filterType !== "all") result = result.filter(a => a.asset_type_id === filterType);
    if (search) {
      const s = search.toLowerCase();
      result = result.filter(a =>
        a.name?.toLowerCase().includes(s) || a.asset_tag?.toLowerCase().includes(s) ||
        a.serial_number?.toLowerCase().includes(s) || a.make?.toLowerCase().includes(s) || a.model?.toLowerCase().includes(s)
      );
    }
    return result;
  }, [assets, filterStatus, filterType, search]);

  const warrantyColor = (expiry: string | null) => {
    if (!expiry) return "";
    const d = new Date(expiry);
    const now = new Date();
    if (d < now) return "text-destructive";
    if (d.getTime() - now.getTime() < 90 * 86400000) return "text-warning";
    return "text-accent";
  };

  const handleExportCSV = () => {
    const headers = ["Asset Tag", "Name", "Type", "Make", "Model", "Status", "Assigned To", "Serial Number"];
    const rows = filtered.map(a => [a.asset_tag, a.name, a.asset_type?.name, a.make, a.model, a.status, a.assigned_to?.full_name, a.serial_number].map(v => `"${v ?? ""}"`));
    const csv = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "assets.csv";
    a.click();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-semibold">Assets</h1>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCSV}><Download className="h-4 w-4 mr-1" /> Export</Button>
          <Button size="sm" onClick={() => navigate("/agent/assets/new")}><Plus className="h-4 w-4 mr-1" /> New Asset</Button>
        </div>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input placeholder="Search assets..." value={search} onChange={e => setSearch(e.target.value)} className="pl-8 h-8 text-sm" />
        </div>
        <Select value={filterStatus} onValueChange={setFilterStatus}>
          <SelectTrigger className="w-[120px] h-8 text-xs"><SelectValue placeholder="Status" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            {Object.keys(STATUS_COLORS).map(s => <SelectItem key={s} value={s}>{s.replace(/_/g, " ")}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-[140px] h-8 text-xs"><SelectValue placeholder="Type" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {assetTypes.map(t => <SelectItem key={t.id} value={t.id}>{t.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-2xs w-[90px]">Tag</TableHead>
                <TableHead className="text-2xs">Name</TableHead>
                <TableHead className="text-2xs w-[100px]">Type</TableHead>
                <TableHead className="text-2xs w-[140px]">Make / Model</TableHead>
                <TableHead className="text-2xs w-[80px]">Status</TableHead>
                <TableHead className="text-2xs w-[120px]">Assigned To</TableHead>
                <TableHead className="text-2xs w-[100px]">Department</TableHead>
                <TableHead className="text-2xs w-[100px]">Warranty</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => <TableRow key={i}>{Array.from({ length: 8 }).map((_, j) => <TableCell key={j}><div className="h-4 bg-muted rounded animate-pulse" /></TableCell>)}</TableRow>)
              ) : filtered.length === 0 ? (
                <TableRow><TableCell colSpan={8} className="text-center py-8"><HardDrive className="h-8 w-8 text-muted-foreground/40 mx-auto mb-2" /><p className="text-sm text-muted-foreground">No assets found</p><p className="text-xs text-muted-foreground mt-1">Add your first asset to start tracking inventory.</p></TableCell></TableRow>
              ) : paginate(filtered, page).map(a => (
                <TableRow key={a.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/agent/assets/${a.id}`)}>
                  <TableCell className="font-mono text-xs text-muted-foreground">{a.asset_tag ?? "—"}</TableCell>
                  <TableCell className="text-sm font-medium truncate max-w-[200px]">{a.name}</TableCell>
                  <TableCell className="text-xs">{a.asset_type?.name ?? "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground truncate">{[a.make, a.model].filter(Boolean).join(" ") || "—"}</TableCell>
                  <TableCell><Badge variant="secondary" className={`text-[10px] px-1.5 capitalize ${STATUS_COLORS[a.status] ?? ""}`}>{a.status}</Badge></TableCell>
                  <TableCell className="text-xs truncate">{a.assigned_to?.full_name ?? "—"}</TableCell>
                  <TableCell className="text-xs truncate">{a.department?.name ?? "—"}</TableCell>
                  <TableCell className={`text-xs ${warrantyColor(a.warranty_expiry)}`}>{a.warranty_expiry ? new Date(a.warranty_expiry).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" }) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      <PaginationControls page={page} totalItems={filtered.length} onPageChange={setPage} />
    </div>
  );
}
