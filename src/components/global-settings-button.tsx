import React from "react";
import { useSettings } from "@/components/settings-provider";
import { useTranslation } from "@/hooks/use-translation";
import { Button } from "@/components/ui/button";
import { Settings, Globe, Palette, Check } from "lucide-react";

export function GlobalSettingsButton({ align = "right" }: { align?: "left" | "right" }) {
  const { language, theme, setLanguage, setTheme } = useSettings();
  const { t } = useTranslation();
  const detailsRef = React.useRef<HTMLDetailsElement>(null);

  const chooseLanguage = (value: "pt-BR" | "en-US" | "es-ES") => {
    detailsRef.current?.removeAttribute("open");
    setLanguage(value);
  };

  const chooseTheme = (value: "white" | "black" | "blue") => {
    detailsRef.current?.removeAttribute("open");
    setTheme(value);
  };

  return (
    <details ref={detailsRef} className="group/settings relative" data-no-translate>
      <Button asChild variant="ghost" size="icon" className="h-9 w-9 rounded-full transition-none hover:bg-accent/50">
        <summary aria-label={t("settings.title")} title={t("settings.title")} className="list-none [&::-webkit-details-marker]:hidden">
          <Settings className="h-5 w-5 text-muted-foreground" />
        </summary>
      </Button>

      <div role="menu" className={`glass-effect absolute top-full z-50 mt-1 w-56 rounded-md border bg-popover p-1 text-popover-foreground shadow-md ${align === "left" ? "left-0" : "right-0"}`}>
        <div className="px-2 py-1.5 text-sm font-bold text-primary">{t("settings.title")}</div>
        <div className="-mx-1 my-1 h-px bg-muted" />

        <div className="px-2 py-1.5">
          <div className="mb-1 flex items-center gap-2 text-sm font-medium">
            <Globe className="h-4 w-4 text-blue-400" />
            <span>{t("settings.language")}</span>
          </div>
          {(["pt-BR", "en-US", "es-ES"] as const).map((value) => (
            <Button key={value} variant="ghost" onClick={() => chooseLanguage(value)} className="h-8 w-full justify-between px-2 font-normal">
              <span>{value === "pt-BR" ? "🇧🇷 Português" : value === "en-US" ? "🇺🇸 English" : "🇪🇸 Español"}</span>
              {language === value && <Check className="h-4 w-4 text-primary" />}
            </Button>
          ))}
        </div>

        <div className="-mx-1 my-1 h-px bg-muted" />
        <div className="px-2 py-1.5">
          <div className="mb-1 flex items-center gap-2 text-sm font-medium">
            <Palette className="h-4 w-4 text-purple-400" />
            <span>{t("settings.theme")}</span>
          </div>
          {(["white", "black", "blue"] as const).map((value) => (
            <Button key={value} variant="ghost" onClick={() => chooseTheme(value)} className="h-8 w-full justify-between px-2 font-normal">
              <span>{t(`settings.themes.${value}`)}</span>
              {theme === value && <Check className="h-4 w-4 text-primary" />}
            </Button>
          ))}
        </div>
      </div>
    </details>
  );
}
