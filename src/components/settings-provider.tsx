import React, { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

type Language = "pt-BR" | "en-US" | "es-ES";
type Theme = "white" | "black" | "blue";

interface SettingsContextType {
  language: Language;
  theme: Theme;
  setLanguage: (lang: Language) => Promise<void>;
  setTheme: (theme: Theme) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("pt-BR");
  const [theme, setThemeState] = useState<Theme>("black");

  useEffect(() => {
    // Preferência local (aplica instantaneamente, mesmo deslogado)
    try {
      const storedLang = localStorage.getItem("nexora.language") as Language | null;
      const storedTheme = localStorage.getItem("nexora.theme") as Theme | null;
      if (storedLang) setLanguageState(storedLang);
      if (storedTheme) setThemeState(storedTheme);
    } catch {
      /* storage indisponível */
    }

    const loadSettings = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        const { data } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", session.user.id)
          .single();

        if (data) {
          const profile = data as any;
          if (profile.language) setLanguageState(profile.language as Language);
          if (profile.theme) setThemeState(profile.theme as Theme);
        }
      }
    };
    loadSettings();
  }, []);

  useEffect(() => {
    // Apply theme class to body
    document.documentElement.classList.remove("theme-white", "theme-black", "theme-blue", "dark");
    document.documentElement.classList.add(`theme-${theme}`);
    if (theme === "black" || theme === "blue") {
      document.documentElement.classList.add("dark");
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = async (lang: Language) => {
    setLanguageState(lang);
    try { localStorage.setItem("nexora.language", lang); } catch { /* noop */ }
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await supabase.from("profiles").update({ language: lang } as any).eq("id", session.user.id);
    }
  };

  const setTheme = async (newTheme: Theme) => {
    setThemeState(newTheme);
    try { localStorage.setItem("nexora.theme", newTheme); } catch { /* noop */ }
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await supabase.from("profiles").update({ theme: newTheme } as any).eq("id", session.user.id);
    }
  };

  return (
    <SettingsContext.Provider value={{ language, theme, setLanguage, setTheme }}>
      {children}
    </SettingsContext.Provider>
  );
}

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("useSettings must be used within SettingsProvider");
  return context;
};
