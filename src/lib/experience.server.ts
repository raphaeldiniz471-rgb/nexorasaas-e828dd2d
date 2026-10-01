import type { ExperienceProfile, ExperienceStyle, Language } from "@/lib/experience";
import { DEFAULT_EXPERIENCE, LANGUAGE_NAMES, normalizeLanguage, normalizeStyle } from "@/lib/experience";

type Db = { from: (table: string) => any };

export async function loadServerExperience(db: Db, userId: string): Promise<ExperienceProfile> {
  const { data } = await db.from("profiles")
    .select("display_name,avatar_url,onboarding_completed,onboarding_version,onboarding_step,experience_style,preferred_language,user_type,role_context,team_size,primary_goals")
    .eq("id", userId)
    .maybeSingle();
  return {
    ...DEFAULT_EXPERIENCE,
    ...(data ?? {}),
    experience_style: normalizeStyle(data?.experience_style),
    preferred_language: normalizeLanguage(data?.preferred_language),
    primary_goals: Array.isArray(data?.primary_goals) ? data.primary_goals : [],
  };
}

const PERSONALITY_INSTRUCTIONS: Record<ExperienceStyle, string> = {
  playful: "Comunique-se de forma próxima, criativa e encorajadora, com energia moderada e sugestões exploratórias. Preserve precisão e profissionalismo; não infantilize nem exagere em emojis.",
  professional: "Comunique-se de forma estratégica, organizada, objetiva e sofisticada. Priorize hierarquia, clareza, confiança e decisões fundamentadas.",
  practical: "Comunique-se de forma direta, curta e orientada à ação. Comece pelo próximo passo útil e remova informações que não ajudam na execução.",
};

export function languageInstruction(language: Language, displayName?: string | null, style: ExperienceStyle = "professional") {
  const name = displayName?.trim() ? ` O usuário prefere ser chamado de ${displayName.trim()}.` : "";
  return `Idioma predominante configurado: ${LANGUAGE_NAMES[language]}. Responda e gere títulos, instruções e artefatos nesse idioma, salvo quando o usuário escrever deliberadamente em outro idioma ou pedir uma tradução.${name}\nPersonalidade Nexora ativa: ${style}. ${PERSONALITY_INSTRUCTIONS[style]}`;
}