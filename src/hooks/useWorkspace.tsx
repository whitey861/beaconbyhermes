import { createContext, useContext, useState, ReactNode, useEffect } from "react";
import { useAuth } from "./useAuth";
import { getTheme, type WorkspaceTheme } from "@/lib/workspaceThemes";

interface WorkspaceContextType {
  currentWorkspaceId: string | null;
  currentWorkspaceSlug: string | null;
  currentWorkspaceName: string | null;
  currentWorkspaceColour: string | null;
  currentWorkspaceShortName: string | null;
  currentWorkspaceRole: string | null;
  theme: WorkspaceTheme;
  setCurrentWorkspace: (slug: string) => void;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(undefined);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { agentWorkspaces } = useAuth();
  const [currentSlug, setCurrentSlug] = useState<string | null>(null);

  useEffect(() => {
    if (agentWorkspaces.length > 0 && !currentSlug) {
      const saved = localStorage.getItem("pmhc_workspace");
      const found = agentWorkspaces.find(w => w.workspace_slug === saved);
      setCurrentSlug(found ? found.workspace_slug : agentWorkspaces[0].workspace_slug);
    }
  }, [agentWorkspaces, currentSlug]);

  const setCurrentWorkspace = (slug: string) => {
    setCurrentSlug(slug);
    localStorage.setItem("pmhc_workspace", slug);
  };

  const current = agentWorkspaces.find(w => w.workspace_slug === currentSlug);
  const currentWorkspaceRole = current?.workspace_role ?? null;
  const theme = getTheme(currentSlug);

  // Apply CSS custom properties whenever the theme changes
  useEffect(() => {
    const root = document.documentElement;
    Object.entries(theme.cssVars).forEach(([prop, value]) => {
      root.style.setProperty(prop, value);
    });
    if (current?.workspace_slug) {
      root.setAttribute("data-ws", current.workspace_slug);
    } else {
      root.removeAttribute("data-ws");
    }
  }, [theme]);

  return (
    <WorkspaceContext.Provider
      value={{
        currentWorkspaceId: current?.workspace_id ?? null,
        currentWorkspaceSlug: current?.workspace_slug ?? null,
        currentWorkspaceRole,
        currentWorkspaceName: current?.workspace_name ?? null,
        currentWorkspaceColour: current?.workspace_colour ?? null,
        currentWorkspaceShortName: current?.workspace_short_name ?? null,
        theme,
        setCurrentWorkspace,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used within WorkspaceProvider");
  return context;
}
