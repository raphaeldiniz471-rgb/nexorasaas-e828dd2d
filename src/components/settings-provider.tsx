import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_EXPERIENCE, normalizeLanguage, normalizeStyle, type ExperienceProfile, type ExperienceStyle, type Language } from "@/lib/experience";

interface SettingsContextType {
  language: Language;
  theme: "white" | "black" | "blue";
  experienceStyle: ExperienceStyle;
  profile: ExperienceProfile;
  ready: boolean;
  setLanguage: (lang: Language) => Promise<void>;
  setTheme: (theme: "white" | "black" | "blue") => Promise<void>;
  setExperienceStyle: (style: ExperienceStyle) => Promise<void>;
  refreshExperience: () => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>("pt-BR");
  const [experienceStyle, setExperienceStyleState] = useState<ExperienceStyle>("professional");
  const [profile, setProfile] = useState<ExperienceProfile>(DEFAULT_EXPERIENCE);
  const [ready, setReady] = useState(false);

  const refreshExperience = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setReady(true); return; }
    const { data } = await supabase.from("profiles")
      .select("display_name,avatar_url,onboarding_completed,onboarding_version,onboarding_step,experience_style,preferred_language,user_type,role_context,team_size,primary_goals")
      .eq("id", session.user.id).maybeSingle();
    if (data) {
      const next = {
        ...DEFAULT_EXPERIENCE,
        ...data,
        experience_style: normalizeStyle(data.experience_style),
        preferred_language: normalizeLanguage(data.preferred_language),
        primary_goals: Array.isArray(data.primary_goals) ? data.primary_goals : [],
      } as ExperienceProfile;
      setProfile(next);
      setLanguageState(next.preferred_language);
      setExperienceStyleState(next.experience_style);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    // Preferência local (aplica instantaneamente, mesmo deslogado)
    try {
      const storedLang = localStorage.getItem("nexora.language");
      const storedStyle = localStorage.getItem("nexora.experience");
      if (storedLang) setLanguageState(normalizeLanguage(storedLang));
      if (storedStyle) setExperienceStyleState(normalizeStyle(storedStyle));
    } catch {
      /* storage indisponível */
    }

    void refreshExperience();
  }, [refreshExperience]);

  useEffect(() => {
    // Apply theme class to body
    document.documentElement.classList.remove("theme-white", "theme-black", "theme-blue", "dark");
    document.documentElement.classList.add("dark");
    document.documentElement.dataset.experience = experienceStyle;
    document.documentElement.dataset.personality = experienceStyle;
    try { localStorage.setItem("nexora.experience", experienceStyle); } catch { /* noop */ }
  }, [experienceStyle]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = "ltr";
  }, [language]);

  const setLanguage = async (lang: Language) => {
    setLanguageState(lang);
    try { localStorage.setItem("nexora.language", lang); } catch { /* noop */ }
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await supabase.from("profiles").update({ preferred_language: lang }).eq("id", session.user.id);
    }
  };

  const setExperienceStyle = async (style: ExperienceStyle) => {
    setExperienceStyleState(style);
    setProfile((current) => ({ ...current, experience_style: style }));
    try { localStorage.setItem("nexora.experience", style); } catch { /* noop */ }
    const { data: { session } } = await supabase.auth.getSession();
    if (session) {
      await supabase.from("profiles").update({ experience_style: style, nexora_personality: style === "playful" ? "ludica" : style === "practical" ? "pratica" : "profissional" }).eq("id", session.user.id);
    }
  };

  const setTheme = async (theme: "white" | "black" | "blue") => setExperienceStyle(theme === "white" ? "practical" : theme === "blue" ? "playful" : "professional");
  const theme: "white" | "black" | "blue" = experienceStyle === "practical" ? "white" : experienceStyle === "playful" ? "blue" : "black";
  const value = useMemo(() => ({ language, theme, experienceStyle, profile, ready, setLanguage, setTheme, setExperienceStyle, refreshExperience }), [language, theme, experienceStyle, profile, ready, refreshExperience]);

  return (
    <SettingsContext.Provider value={value}>
      {children}
    </SettingsContext.Provider>
  );
}

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) throw new Error("useSettings must be used within SettingsProvider");
  return context;
};
