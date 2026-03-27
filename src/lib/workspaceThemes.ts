/**
 * PMHC ServiceHub — Workspace Colour Themes
 *
 * IT (#1B4F8A navy): PMHC's established brand colour. Technology, trust, infrastructure.
 *
 * HR (#6D28D9 violet): People, creativity, warmth. Violet is associated with people-focused
 *   functions. Distinct from every other workspace. Never confused with IT.
 *
 * Legal (#1E3A8A legal blue): Deep cobalt — the colour of law, authority, and precision.
 *   Distinct from IT's navy (more blue, less grey-steel) while maintaining professional gravitas.
 *
 * Finance (#065F46 emerald): Money, growth, stability. Deep green is universally understood
 *   as the colour of finance.
 *
 * Payroll (#9D174D claret): Distinctive, warm, memorable. Chosen to be completely unlike
 *   Finance (avoids the "both money-related" confusion).
 */

export type WorkspaceTheme = {
  slug: string;
  primary: string;
  dark: string;
  light: string;
  accent: string;
  text: string;
  cssVars: Record<string, string>;
};

export const WORKSPACE_THEMES: Record<string, WorkspaceTheme> = {
  it: {
    slug: "it",
    primary: "#1B4F8A",
    dark: "#0F2D54",
    light: "#EFF6FF",
    accent: "#3B82F6",
    text: "#FFFFFF",
    cssVars: {
      "--ws-primary": "#1B4F8A",
      "--ws-dark": "#0F2D54",
      "--ws-light": "#EFF6FF",
      "--ws-accent": "#3B82F6",
      "--ws-text": "#FFFFFF",
      "--ws-primary-rgb": "27, 79, 138",
      "--ws-accent-rgb": "59, 130, 246",
    },
  },
  hr: {
    slug: "hr",
    primary: "#6D28D9",
    dark: "#4C1D95",
    light: "#F5F3FF",
    accent: "#8B5CF6",
    text: "#FFFFFF",
    cssVars: {
      "--ws-primary": "#6D28D9",
      "--ws-dark": "#4C1D95",
      "--ws-light": "#F5F3FF",
      "--ws-accent": "#8B5CF6",
      "--ws-text": "#FFFFFF",
      "--ws-primary-rgb": "109, 40, 217",
      "--ws-accent-rgb": "139, 92, 246",
    },
  },
  legal: {
    slug: "legal",
    primary: "#1E3A8A",
    dark: "#172554",
    light: "#EFF3FF",
    accent: "#3B5FC0",
    text: "#FFFFFF",
    cssVars: {
      "--ws-primary": "#1E3A8A",
      "--ws-dark": "#172554",
      "--ws-light": "#EFF3FF",
      "--ws-accent": "#3B5FC0",
      "--ws-text": "#FFFFFF",
      "--ws-primary-rgb": "30, 58, 138",
      "--ws-accent-rgb": "59, 95, 192",
    },
  },
  finance: {
    slug: "finance",
    primary: "#065F46",
    dark: "#022C22",
    light: "#ECFDF5",
    accent: "#10B981",
    text: "#FFFFFF",
    cssVars: {
      "--ws-primary": "#065F46",
      "--ws-dark": "#022C22",
      "--ws-light": "#ECFDF5",
      "--ws-accent": "#10B981",
      "--ws-text": "#FFFFFF",
      "--ws-primary-rgb": "6, 95, 70",
      "--ws-accent-rgb": "16, 185, 129",
    },
  },
  payroll: {
    slug: "payroll",
    primary: "#9D174D",
    dark: "#5C0F2E",
    light: "#FFF1F5",
    accent: "#EC4899",
    text: "#FFFFFF",
    cssVars: {
      "--ws-primary": "#9D174D",
      "--ws-dark": "#5C0F2E",
      "--ws-light": "#FFF1F5",
      "--ws-accent": "#EC4899",
      "--ws-text": "#FFFFFF",
      "--ws-primary-rgb": "157, 23, 77",
      "--ws-accent-rgb": "236, 72, 153",
    },
  },
};

export const PLATFORM_THEME: WorkspaceTheme = {
  slug: "platform",
  primary: "#1B4F8A",
  dark: "#0F2D54",
  light: "#EFF6FF",
  accent: "#00A651",
  text: "#FFFFFF",
  cssVars: {
    "--ws-primary": "#1B4F8A",
    "--ws-dark": "#0F2D54",
    "--ws-light": "#EFF6FF",
    "--ws-accent": "#00A651",
    "--ws-text": "#FFFFFF",
    "--ws-primary-rgb": "27, 79, 138",
    "--ws-accent-rgb": "0, 166, 81",
  },
};

export function getTheme(slug?: string | null): WorkspaceTheme {
  if (!slug) return PLATFORM_THEME;
  return WORKSPACE_THEMES[slug] ?? PLATFORM_THEME;
}
