import { useEffect } from "react";
import { useAuth } from "./useAuth";

export function useDarkMode() {
  const { profile } = useAuth();

  useEffect(() => {
    const pref = profile?.preferences?.theme as string | undefined;
    const stored = localStorage.getItem("pmhc_theme");
    const theme = pref || stored || "light";

    if (theme === "dark") {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
    localStorage.setItem("pmhc_theme", theme);
  }, [profile?.preferences]);
}
