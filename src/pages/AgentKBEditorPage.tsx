import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspace } from "@/hooks/useWorkspace";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RichTextEditor } from "@/components/RichTextEditor";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { ArrowLeft, Save, Upload } from "lucide-react";

function slugify(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export default function AgentKBEditorPage() {
  const { id } = useParams<{ id: string }>();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const { currentWorkspaceId } = useWorkspace();
  const { user } = useAuth();

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [summary, setSummary] = useState("");
  const [content, setContent] = useState("");
  const [categoryId, setCategoryId] = useState("__none__");
  const [tags, setTags] = useState("");
  const [visibility, setVisibility] = useState("agents");
  const [status, setStatus] = useState("draft");
  const [categories, setCategories] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);
  const [slugManual, setSlugManual] = useState(false);
  const [confirmAgentsOnly, setConfirmAgentsOnly] = useState(false);

  useEffect(() => {
    if (currentWorkspaceId) {
      supabase.from("kb_categories").select("id, name").eq("workspace_id", currentWorkspaceId).eq("is_active", true)
        .then(({ data }) => { if (data) setCategories(data); });
    }
    if (!isNew && id) {
      supabase.from("kb_articles").select("*").eq("id", id).single().then(({ data }) => {
        if (data) {
          setTitle(data.title);
          setSlug(data.slug ?? "");
          setSummary(data.summary ?? "");
          setContent(data.content);
          setCategoryId(data.category_id ?? "__none__");
          setTags((data.tags ?? []).join(", "));
          setVisibility(data.visibility ?? "agents");
          setStatus(data.status ?? "draft");
          setSlugManual(true);
        }
      });
    }
  }, [id, currentWorkspaceId]);

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!slugManual) setSlug(slugify(val));
  };

  const handleImageUpload = async (file: File): Promise<string> => {
    if (!currentWorkspaceId) throw new Error("No workspace selected");
    const ext = file.name.split(".").pop()?.toLowerCase() || "png";
    const path = `${currentWorkspaceId}/${crypto.randomUUID()}.${ext}`;
    const { error } = await supabase.storage.from("kb-images").upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    const { data } = supabase.storage.from("kb-images").getPublicUrl(path);
    return data.publicUrl;
  };

  // Publishing an agents-only article won't surface it in the staff portal, so
  // confirm the author meant to before going ahead.
  const handlePublish = () => {
    if (!title.trim()) return;
    if (visibility === "agents") {
      setConfirmAgentsOnly(true);
      return;
    }
    handleSave(true);
  };

  const handleSave = async (publishNow?: boolean, visibilityOverride?: string) => {
    if (!title.trim() || !content.trim() || !currentWorkspaceId || !user) return;
    setSaving(true);
    const finalStatus = publishNow ? "published" : status;
    const finalVisibility = visibilityOverride ?? visibility;
    const payload = {
      title, slug, summary, content,
      category_id: categoryId && categoryId !== "__none__" ? categoryId : null,
      tags: tags.split(",").map(t => t.trim()).filter(Boolean),
      visibility: finalVisibility, status: finalStatus,
      workspace_id: currentWorkspaceId,
      author_id: user.id,
      ...(publishNow && finalStatus === "published" ? { published_at: new Date().toISOString() } : {}),
    };

    let error;
    if (isNew) {
      ({ error } = await supabase.from("kb_articles").insert(payload));
    } else {
      ({ error } = await supabase.from("kb_articles").update(payload).eq("id", id));
    }

    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success(publishNow ? "Article published!" : "Article saved");
    navigate("/agent/kb");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate("/agent/kb")}><ArrowLeft className="h-4 w-4" /></Button>
          <h1 className="text-lg font-semibold">{isNew ? "New Article" : "Edit Article"}</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={saving || !title.trim()} onClick={() => handleSave(false)}>
            <Save className="h-3.5 w-3.5 mr-1" /> Save Draft
          </Button>
          <Button size="sm" disabled={saving || !title.trim()} onClick={handlePublish}>
            <Upload className="h-3.5 w-3.5 mr-1" /> Publish
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px] gap-4">
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Title</Label>
                <Input value={title} onChange={e => handleTitleChange(e.target.value)} className="text-sm" placeholder="Article title" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Slug</Label>
                <Input value={slug} onChange={e => { setSlug(e.target.value); setSlugManual(true); }} className="text-sm font-mono" placeholder="article-slug" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Summary</Label>
                <Textarea value={summary} onChange={e => setSummary(e.target.value)} className="text-sm" placeholder="Brief summary shown in search results" rows={2} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Content</CardTitle></CardHeader>
            <CardContent className="p-4">
              <RichTextEditor content={content} onChange={setContent} placeholder="Write your article content..." onImageUpload={handleImageUpload} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Settings</CardTitle></CardHeader>
            <CardContent className="p-4 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-xs">Status</Label>
                <Select value={status} onValueChange={setStatus}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="published">Published</SelectItem>
                    <SelectItem value="archived">Archived</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Visibility</Label>
                <Select value={visibility} onValueChange={setVisibility}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="agents">Agents Only</SelectItem>
                    <SelectItem value="all_staff">All Staff</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Category</Label>
                <Select value={categoryId} onValueChange={setCategoryId}>
                  <SelectTrigger className="h-8 text-xs"><SelectValue placeholder="Select category" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">None</SelectItem>
                    {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Tags</Label>
                <Input value={tags} onChange={e => setTags(e.target.value)} className="text-sm" placeholder="tag1, tag2, tag3" />
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      <AlertDialog open={confirmAgentsOnly} onOpenChange={setConfirmAgentsOnly}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Publish to agents only?</AlertDialogTitle>
            <AlertDialogDescription>
              This article's visibility is set to "Agents Only", so staff won't see it in the self-service portal. Make it visible to all staff, or publish it for agents only.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { setConfirmAgentsOnly(false); handleSave(true); }}
              className="bg-transparent border text-foreground hover:bg-muted"
            >
              Publish for agents only
            </AlertDialogAction>
            <AlertDialogAction
              onClick={() => { setConfirmAgentsOnly(false); setVisibility("all_staff"); handleSave(true, "all_staff"); }}
            >
              Make visible to all staff
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
