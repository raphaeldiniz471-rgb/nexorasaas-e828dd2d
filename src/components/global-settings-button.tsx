import React from "react";
import { useSettings } from "@/components/settings-provider";
import { useTranslation } from "@/hooks/use-translation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuPortal,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Settings, Globe, Palette, Check } from "lucide-react";

export function GlobalSettingsButton() {
  const { language, theme, setLanguage, setTheme } = useSettings();
  const { t } = useTranslation();
  const [open, setOpen] = React.useState(false);

  return (
    <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("settings.title")}
          title={t("settings.title")}
          onPointerDownCapture={(event) => {
            event.preventDefault();
            setOpen(true);
          }}
          className="h-9 w-9 rounded-full hover:bg-accent/50 transition-none"
        >
          <Settings className="h-5 w-5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        forceMount
        align="end"
        data-no-translate
        className="w-56 glass-effect data-[state=closed]:hidden data-[state=open]:animate-none"
      >
        <DropdownMenuLabel className="font-bold text-primary">{t("settings.title")}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        
        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2 cursor-pointer">
            <Globe className="h-4 w-4 text-blue-400" />
            <span>{t("settings.language")}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuPortal>
            <DropdownMenuSubContent className="glass-effect">
              <DropdownMenuItem onClick={() => setLanguage("pt-BR")} className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2">🇧🇷 Português</span>
                {language === "pt-BR" && <Check className="h-4 w-4 text-primary" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setLanguage("en-US")} className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2">🇺🇸 English</span>
                {language === "en-US" && <Check className="h-4 w-4 text-primary" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setLanguage("es-ES")} className="flex items-center justify-between cursor-pointer">
                <span className="flex items-center gap-2">🇪🇸 Español</span>
                {language === "es-ES" && <Check className="h-4 w-4 text-primary" />}
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>

        <DropdownMenuSub>
          <DropdownMenuSubTrigger className="flex items-center gap-2 cursor-pointer">
            <Palette className="h-4 w-4 text-purple-400" />
            <span>{t("settings.theme")}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuPortal>
            <DropdownMenuSubContent className="glass-effect">
              <DropdownMenuItem onClick={() => setTheme("white")} className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full border bg-white" title={t("settings.themes.white")} />
                  <span>{t("settings.themes.white")}</span>
                </div>
                {theme === "white" && <Check className="h-4 w-4 text-primary" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme("black")} className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full border bg-black shadow-inner" title={t("settings.themes.black")} />
                  <span>{t("settings.themes.black")}</span>
                </div>
                {theme === "black" && <Check className="h-4 w-4 text-primary" />}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setTheme("blue")} className="flex items-center justify-between cursor-pointer">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full border bg-blue-600 shadow-inner" title={t("settings.themes.blue")} />
                  <span>{t("settings.themes.blue")}</span>
                </div>
                {theme === "blue" && <Check className="h-4 w-4 text-primary" />}
              </DropdownMenuItem>
            </DropdownMenuSubContent>
          </DropdownMenuPortal>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
