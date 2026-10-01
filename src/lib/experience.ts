export const EXPERIENCE_VERSION = 1;

export const LANGUAGES = [
  { value: "pt-BR", label: "Português (Brasil)" },
  { value: "pt-PT", label: "Português (Portugal)" },
  { value: "en", label: "English" },
  { value: "es", label: "Español" },
  { value: "fr", label: "Français" },
  { value: "de", label: "Deutsch" },
  { value: "it", label: "Italiano" },
] as const;

export type Language = (typeof LANGUAGES)[number]["value"];
export type ExperienceStyle = "professional" | "practical" | "playful";

export type ExperienceProfile = {
  display_name: string | null;
  avatar_url: string | null;
  onboarding_completed: boolean;
  onboarding_version: number;
  onboarding_step: number;
  experience_style: ExperienceStyle;
  preferred_language: Language;
  user_type: string | null;
  role_context: string | null;
  team_size: string | null;
  primary_goals: string[];
};

export const DEFAULT_EXPERIENCE: ExperienceProfile = {
  display_name: null,
  avatar_url: null,
  onboarding_completed: false,
  onboarding_version: 0,
  onboarding_step: 0,
  experience_style: "professional",
  preferred_language: "pt-BR",
  user_type: null,
  role_context: null,
  team_size: null,
  primary_goals: [],
};

export function normalizeLanguage(value: unknown): Language {
  if (value === "en-US") return "en";
  if (value === "es-ES") return "es";
  return LANGUAGES.some((item) => item.value === value) ? value as Language : "pt-BR";
}

export function normalizeStyle(value: unknown): ExperienceStyle {
  return value === "practical" || value === "playful" || value === "professional" ? value : "professional";
}

export const LANGUAGE_NAMES: Record<Language, string> = {
  "pt-BR": "português do Brasil",
  "pt-PT": "português de Portugal",
  en: "inglês",
  es: "espanhol",
  fr: "francês",
  de: "alemão",
  it: "italiano",
};