import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

interface Profile {
  id: string;
  email: string;
  full_name: string;
  display_name: string | null;
  platform_role: string;
  department_id: string | null;
  location_id: string | null;
  avatar_url: string | null;
  job_title: string | null;
  preferences: Record<string, any> | null;
}

interface WorkspaceAgent {
  workspace_id: string;
  workspace_role: string;
  workspace_slug: string;
  workspace_name: string;
  workspace_short_name: string;
  workspace_colour: string;
  workspace_icon: string | null;
}

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  agentWorkspaces: WorkspaceAgent[];
  isLoading: boolean;
  isSuperAdmin: boolean;
  isAgent: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
  signInWithMagicLink: (email: string) => Promise<{ error: Error | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [agentWorkspaces, setAgentWorkspaces] = useState<WorkspaceAgent[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase
      .from("profiles")
      .select("id, email, full_name, display_name, platform_role, department_id, location_id, avatar_url, job_title, preferences")
      .eq("id", userId)
      .single();
    if (data) setProfile(data as Profile);
  };

  const fetchAgentWorkspaces = async (userId: string) => {
    const { data } = await supabase
      .from("workspace_agents")
      .select(`
        workspace_id,
        workspace_role,
        workspaces!inner (slug, name, short_name, colour, icon)
      `)
      .eq("profile_id", userId)
      .eq("is_active", true);

    if (data) {
      setAgentWorkspaces(
        data.map((d: any) => ({
          workspace_id: d.workspace_id,
          workspace_role: d.workspace_role,
          workspace_slug: d.workspaces.slug,
          workspace_name: d.workspaces.name,
          workspace_short_name: d.workspaces.short_name,
          workspace_colour: d.workspaces.colour,
          workspace_icon: d.workspaces.icon,
        }))
      );
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await fetchProfile(user.id);
      await fetchAgentWorkspaces(user.id);
    }
  };

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          setTimeout(async () => {
            await fetchProfile(session.user.id);
            await fetchAgentWorkspaces(session.user.id);
            setIsLoading(false);
          }, 0);
        } else {
          setProfile(null);
          setAgentWorkspaces([]);
          setIsLoading(false);
        }
      }
    );

    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        fetchProfile(session.user.id).then(() =>
          fetchAgentWorkspaces(session.user.id).then(() =>
            setIsLoading(false)
          )
        );
      } else {
        setIsLoading(false);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error as Error | null };
  };

  const signUp = async (email: string, password: string, fullName: string) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    });
    return { error: error as Error | null };
  };

  const signInWithMagicLink = async (email: string) => {
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: window.location.origin },
    });
    return { error: error as Error | null };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        agentWorkspaces,
        isLoading,
        isSuperAdmin: profile?.platform_role === "super_admin",
        isAgent: agentWorkspaces.length > 0,
        signIn,
        signUp,
        signInWithMagicLink,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within AuthProvider");
  return context;
}
