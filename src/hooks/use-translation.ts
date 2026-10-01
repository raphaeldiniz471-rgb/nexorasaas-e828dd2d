import { useSettings } from "@/components/settings-provider";
import ptBR from "@/locales/pt-BR/common.json";
import enUS from "@/locales/en-US/common.json";
import esES from "@/locales/es-ES/common.json";

const translations = {
  "pt-BR": ptBR,
  "en-US": enUS,
  "es-ES": esES,
};

export function useTranslation() {
  const { language } = useSettings();
  
  const t = (key: string) => {
    const keys = key.split(".");
    const legacyLanguage = language === "en" ? "en-US" : language === "es" ? "es-ES" : "pt-BR";
    let current: any = translations[legacyLanguage] || translations["pt-BR"];
    
    for (const k of keys) {
      if (current && current[k]) {
        current = current[k];
      } else {
        return key;
      }
    }
    return current;
  };

  return { t, language };
}
