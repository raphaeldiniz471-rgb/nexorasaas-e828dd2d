import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { Check, ChevronDown, Globe, LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { previewAddress, previewScreens } from "@/lib/preview-routes";

/** Same-origin frame navigation; never switches sessions or grants a role to visit a screen. */
export function PreviewAddressBar({ html, baseUrl, frameRef }: { html: string; baseUrl: string; frameRef: RefObject<HTMLIFrameElement | null> }) {
  const screens = useMemo(() => previewScreens(html), [html]);
  const [active, setActive] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  // Desktop and mobile panels coexist; use this bar's own frame, never a hidden sibling.
  const getFrame = useCallback(() => triggerRef.current?.closest(".nx-studio-preview")?.querySelector<HTMLIFrameElement>("iframe") ?? frameRef.current, [frameRef]);
  useEffect(() => {
    setActive("");
    // The frame can be remounted independently (refresh/device). Follow its actual window,
    // without adding a listener to a detached frame or exposing its private URL parameters.
    const read = () => {
      if (document.hidden) return;
      try {
        const frame = getFrame();
        const hash = frame?.contentWindow?.location.hash ?? "";
        const fallback = frame?.contentDocument?.querySelector(".nx-screen[data-default]")?.id ?? "";
        setActive(hash.slice(1) || fallback);
      } catch { setActive(""); }
    };
    read();
    const timer = window.setInterval(read, 300);
    return () => window.clearInterval(timer);
  }, [html, baseUrl, getFrame]);
  if (!screens.length) return null;
  const current = screens.find((s) => "s-" + s.id === active);
  const address = previewAddress(baseUrl, active ? "#" + active : "");
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button ref={triggerRef} variant="outline" className="mb-2 w-full min-w-0 justify-start gap-2 bg-background text-xs" aria-label="Endereço e telas da prévia" title={address}>
        <Globe className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 truncate text-left font-mono">{address}</span>
        {current && <span className="shrink-0 text-muted-foreground">{current.audience}</span>}
        <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="start" className="z-[80] max-h-80 w-[var(--radix-dropdown-menu-trigger-width)] min-w-60 max-w-[calc(100vw-24px)] overflow-y-auto">
      {screens.map((s) => <DropdownMenuItem key={s.id} className="gap-2 py-2" onSelect={() => {
        try { const frame = getFrame()?.contentWindow; if (frame) frame.location.hash = "s-" + s.id; } catch { /* cross-origin navigation is not permitted */ }
      }}>
        {s.audience === "Dono" ? <LockKeyhole className="size-4 shrink-0 text-muted-foreground" /> : <Globe className="size-4 shrink-0 text-muted-foreground" />}
        <span className="min-w-0 flex-1"><span className="block truncate">{s.label}</span><span className="block truncate font-mono text-xs text-muted-foreground">{s.path} · #s-{s.id}</span></span>
        <span className="shrink-0 text-xs text-muted-foreground">{s.audience}</span>
        <Check className={"size-3.5 shrink-0 " + (current?.id === s.id ? "text-primary" : "invisible")} />
      </DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>;
}