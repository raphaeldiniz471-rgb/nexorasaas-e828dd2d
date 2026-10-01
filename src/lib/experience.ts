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

export const EXPERIENCE_STYLES: ReadonlyArray<{
  value: ExperienceStyle;
  label: string;
  description: string;
  keywords: string;
}> = [
  { value: "playful", label: "Lúdica", description: "Criativa e envolvente.", keywords: "Explorar · aprender · criar" },
  { value: "professional", label: "Profissional", description: "Premium e focada.", keywords: "Foco · produtividade · resultados" },
  { value: "practical", label: "Prática", description: "Simples e eficiente.", keywords: "Simples · rápido · eficiente" },
];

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
  if (typeof value !== "string") return "professional";
  const normalized = value.trim().toLocaleLowerCase("pt-BR").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (normalized === "playful" || normalized === "ludica") return "playful";
  if (normalized === "practical" || normalized === "pratica") return "practical";
  if (normalized === "professional" || normalized === "profissional") return "professional";
  return "professional";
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