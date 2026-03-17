import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { ArrowLeft, BookOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { icons } from "lucide-react";

function getAudienceForProfile(profile: any): string[] {
  const audiences = ["staff"];
  if (profile?.platform_role === "super_admin") audiences.push("agent", "workspace_admin", "super_admin");
  return audiences;
}

export default function HelpSectionPage() {
  const { sectionSlug } = useParams<{ sectionSlug: string }>();
  const { profile } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState<any>(null);
  const [articles, setArticles] = useState<any[]>([]);

  const userAudiences = getAudienceForProfile(profile);

  useEffect(() => {
    const fetch = async () => {
      const { data: sec } = await supabase
        .from("help_sections")
        .select("*")
        .eq("slug", sectionSlug)
        .eq("is_published", true)
        .single();
      setSection(sec);

      if (sec) {
        const { data: arts } = await supabase
          .from("help_articles")
          .select("*")
          .eq("section_id", sec.id)
          .eq("is_published", true)
          .order("sort_order");
        setArticles(
          (arts || []).filter((a: any) => a.audience?.some((aud: string) => userAudiences.includes(aud)))
        );
      }
    };
    fetch();
  }, [sectionSlug, profile]);

  const renderIcon = (iconName: string | null, className?: string) => {
    if (!iconName) return <BookOpen className={className} />;
    const formatted = iconName.split("-").map((s: string, i: number) => i === 0 ? s : s[0].toUpperCase() + s.slice(1)).join("");
    const IconComp = (icons as any)[formatted] || (icons as any)[iconName.charAt(0).toUpperCase() + iconName.slice(1)] || BookOpen;
    return <IconComp className={className} />;
  };

  if (!section) return <div className="p-6 text-muted-foreground">Loading...</div>;

  return (
    <div className="max-w-3xl mx-auto space-y-4 md:space-y-6">
      <Button variant="ghost" size="sm" onClick={() => navigate("/help")} className="gap-1">
        <ArrowLeft className="h-4 w-4" /> Back to Help Centre
      </Button>

      <div className="flex items-center gap-3">
        <div
          className="h-10 w-10 md:h-12 md:w-12 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: `${section.colour}15`, color: section.colour }}
        >
          {renderIcon(section.icon, "h-5 w-5 md:h-6 md:w-6")}
        </div>
        <div>
          <h1 className="text-xl md:text-2xl font-bold">{section.title}</h1>
          {section.description && <p className="text-xs md:text-sm text-muted-foreground">{section.description}</p>}
        </div>
      </div>

      <div className="space-y-2">
        {articles.length === 0 && (
          <p className="text-sm text-muted-foreground">No articles in this section yet.</p>
        )}
        {articles.map((a) => (
          <Card
            key={a.id}
            className="cursor-pointer hover:shadow-md transition-shadow active:bg-muted/30"
            onClick={() => navigate(`/help/${sectionSlug}/${a.slug}`)}
          >
            <CardContent className="p-3 md:p-4">
              <h3 className="text-sm font-semibold">{a.title}</h3>
              {a.summary && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{a.summary}</p>}
              <p className="text-xs text-muted-foreground mt-2">
                Updated {new Date(a.updated_at).toLocaleDateString()}
                {a.views > 0 && ` · ${a.views} views`}
              </p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
