"use client";

import { createContext, useContext, useEffect } from "react";

export type ThemeMode = "light";

interface ThemeContextValue {
  theme: "light";
  resolvedTheme: "light";
  setTheme: (mode: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: "light",
  resolvedTheme: "light",
  setTheme: () => {},
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    try {
      localStorage.removeItem("wdc_theme");
      document.documentElement.classList.add("light");
      document.documentElement.classList.remove("dark");
      document.documentElement.setAttribute("data-theme", "light");

      const cookieSeen = document.cookie.includes("wdc_intro_seen=true");
      const sessionSeen = sessionStorage.getItem("wdc_intro_done") === "1";
      if (cookieSeen || sessionSeen) {
        document.documentElement.classList.add("wdc-intro-dismissed");
        document.documentElement.style.removeProperty("overflow");
        document.body.style.removeProperty("overflow");
        if (!cookieSeen) {
          const isHttps = window.location.protocol === "https:";
          document.cookie = `wdc_intro_seen=true; path=/; max-age=31536000; SameSite=Lax${isHttps ? "; Secure" : ""}`;
        }
      }
    } catch {
      // ignore
    }
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme: "light",
        resolvedTheme: "light",
        setTheme: () => {},
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
