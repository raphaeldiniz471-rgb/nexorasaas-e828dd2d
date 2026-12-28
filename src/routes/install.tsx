import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Apple, Smartphone, Share, Plus, MoreVertical, Download,
  Sparkles, ShieldCheck, Zap, WifiOff, ArrowRight, Check, Copy,
} from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/install")({
  component: InstallPage,
  head: () => ({
    meta: [
      { title: "Instalar Nexora no celular — App Web" },
      { name: "description", content: "Instale o Nexora na tela inicial do seu iPhone ou Android em segundos. App web rápido, offline-ready e sem passar por loja de aplicativos." },
      { property: "og:title", content: "Instale o Nexora no seu celular" },
      { property: "og:description", content: "Adicione o Nexora à tela inicial do iPhone ou Android e use como um app nativo." },
      { property: "og:url", content: "https://mynexora.org/install" },
      { property: "og:type", content: "website" },
    ],
    links: [{ rel: "canonical", href: "https://mynexora.org/install" }],
  }),
});

type Platform = "ios" | "android" | "desktop";

function detectPlatform(): Platform {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "ios";
  if (/android/.test(ua)) return "android";
  return "desktop";
}

function InstallPage() {
  const [platform, setPlatform] = useState<Platform>("desktop");
  const [tab, setTab] = useState<Platform>("ios");
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const p = detectPlatform();
    setPlatform(p);
    setTab(p === "desktop" ? "ios" : p);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };
    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("appinstalled", () => setInstalled(true));

    if (window.matchMedia("(display-mode: standalone)").matches) setInstalled(true);

    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const triggerInstall = async () => {
    if (!deferredPrompt) {
      toast.info("Use o menu do navegador para instalar.", {
        description: platform === "ios" ? "Compartilhar → Adicionar à Tela de Início" : "Menu ⋮ → Instalar app",
      });
      return;
    }
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") toast.success("App instalado!");
    setDeferredPrompt(null);
  };

  const copyLink = () => {
    const url = typeof window !== "undefined" ? window.location.origin : "https://mynexora.org";
    navigator.clipboard.writeText(url).then(
      () => toast.success("Link copiado", { description: url }),
      () => toast.error("Não foi possível copiar"),
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground bg-radial-glow">
      <nav className="sticky top-0 z-30 backdrop-blur bg-background/70 border-b border-border/40">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-primary to-accent grid place-items-center">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="font-bold text-lg tracking-tight">Nexora</span>
          </Link>
          <Button asChild variant="ghost" size="sm"><Link to="/auth">Entrar</Link></Button>
        </div>
      </nav>

      <section className="relative max-w-5xl mx-auto px-4 pt-16 pb-10 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-card/40 px-3 py-1 text-xs text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
          Progressive Web App · sem loja de aplicativos
        </div>
        <h1 className="mt-6 text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-gradient leading-[1.05]">
          Instale o Nexora<br />no seu celular
        </h1>
        <p className="mt-5 max-w-xl mx-auto text-base sm:text-lg text-muted-foreground">
          Um toque para adicionar à tela inicial. Abre em tela cheia, funciona como um app nativo e não pesa no armazenamento.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          {installed ? (
            <Badge className="bg-emerald-500/15 text-emerald-500 border-emerald-500/30 h-9 px-4 text-sm">
              <Check className="h-4 w-4 mr-1" /> App já instalado
            </Badge>
          ) : (
            <Button size="lg" onClick={triggerInstall} className="bg-gradient-to-r from-primary to-accent">
              <Download className="h-4 w-4 mr-2" /> Instalar agora
            </Button>
          )}
          <Button size="lg" variant="outline" onClick={copyLink}>
            <Copy className="h-4 w-4 mr-2" /> Copiar link
          </Button>
        </div>

        <p className="mt-4 text-xs text-muted-foreground">
          Detectamos: <span className="text-foreground font-medium">
            {platform === "ios" ? "iPhone / iPad" : platform === "android" ? "Android" : "Desktop"}
          </span>
        </p>
      </section>

      {/* Benefits */}
      <section className="max-w-5xl mx-auto px-4 pb-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { icon: Zap, title: "Rápido", desc: "Abre instantâneo" },
            { icon: Smartphone, title: "Tela cheia", desc: "Sem barras do navegador" },
            { icon: WifiOff, title: "Leve", desc: "Não ocupa espaço" },
            { icon: ShieldCheck, title: "Seguro", desc: "HTTPS + criptografia" },
          ].map((b) => (
            <Card key={b.title} className="p-4 bg-card/40 border-border/50">
              <b.icon className="h-5 w-5 text-primary" />
              <div className="mt-2 font-semibold text-sm">{b.title}</div>
              <div className="text-xs text-muted-foreground">{b.desc}</div>
            </Card>
          ))}
        </div>
      </section>

      {/* Tabs */}
      <section className="max-w-5xl mx-auto px-4 pb-20">
        <div className="flex gap-2 justify-center mb-6">
          {([
            { id: "ios" as const, label: "iPhone", Icon: Apple },
            { id: "android" as const, label: "Android", Icon: Smartphone },
            { id: "desktop" as const, label: "Desktop", Icon: Download },
          ]).map(({ id, label, Icon }) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2 rounded-full text-sm font-medium border transition ${
                tab === id
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card/40 border-border/60 text-muted-foreground hover:text-foreground"
              }`}
            >
              <Icon className="h-4 w-4 inline mr-1.5" />
              {label}
            </button>
          ))}
        </div>

        <Card className="p-6 sm:p-8 bg-card/40 border-border/50">
          {tab === "ios" && <IosSteps />}
          {tab === "android" && <AndroidSteps />}
          {tab === "desktop" && <DesktopSteps />}
        </Card>

        <p className="mt-6 text-center text-xs text-muted-foreground max-w-lg mx-auto">
          Não funciona dentro de navegadores do Instagram, Facebook ou TikTok. Abra o link no <b>Safari</b> (iOS) ou <b>Chrome</b> (Android).
        </p>

        <div className="mt-10 text-center">
          <Button asChild size="lg" variant="outline">
            <Link to="/">
              Voltar ao início <ArrowRight className="h-4 w-4 ml-1" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}

function Step({ n, icon: Icon, title, children }: { n: number; icon: any; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex gap-4">
      <div className="flex-shrink-0 h-10 w-10 rounded-full bg-gradient-to-br from-primary to-accent grid place-items-center text-primary-foreground font-bold text-sm">
        {n}
      </div>
      <div className="pt-1">
        <div className="flex items-center gap-2 font-semibold">
          <Icon className="h-4 w-4 text-primary" />
          {title}
        </div>
        {children && <div className="text-sm text-muted-foreground mt-1">{children}</div>}
      </div>
    </div>
  );
}

function IosSteps() {
  return (
    <div className="space-y-5">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">iPhone · Safari</div>
      <Step n={1} icon={Apple} title="Abra no Safari">
        Cole ou abra <code className="text-foreground">mynexora.org</code> no navegador Safari.
      </Step>
      <Step n={2} icon={Share} title="Toque em Compartilhar">
        O ícone <b>⬆️</b> fica no rodapé do Safari (ou no topo, no iPad).
      </Step>
      <Step n={3} icon={Plus} title="Adicionar à Tela de Início">
        Role a lista e toque em <b>“Adicionar à Tela de Início”</b>.
      </Step>
      <Step n={4} icon={Check} title="Confirme">
        Toque em <b>“Adicionar”</b> no canto superior direito. Pronto — o ícone da Nexora aparece na sua tela inicial.
      </Step>
    </div>
  );
}

function AndroidSteps() {
  return (
    <div className="space-y-5">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">Android · Chrome</div>
      <Step n={1} icon={Smartphone} title="Abra no Chrome">
        Cole ou abra <code className="text-foreground">mynexora.org</code> no navegador Chrome.
      </Step>
      <Step n={2} icon={MoreVertical} title="Toque no menu ⋮">
        Três pontinhos no canto superior direito.
      </Step>
      <Step n={3} icon={Download} title="Instalar app">
        Toque em <b>“Instalar app”</b> (ou <b>“Adicionar à tela inicial”</b>).
      </Step>
      <Step n={4} icon={Check} title="Confirme">
        Toque em <b>“Instalar”</b>. O app abre como nativo, direto da tela inicial.
      </Step>
    </div>
  );
}

function DesktopSteps() {
  return (
    <div className="space-y-5">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">Desktop · Chrome / Edge</div>
      <Step n={1} icon={Download} title="Ícone de instalação">
        Na barra de endereço, procure o ícone <b>⊕</b> à direita (ou clique no menu ⋮ → <b>Instalar Nexora</b>).
      </Step>
      <Step n={2} icon={Check} title="Instalar">
        Clique em <b>“Instalar”</b>. O Nexora ganha ícone no desktop e no menu de aplicativos.
      </Step>
      <Step n={3} icon={Sparkles} title="Pronto">
        Abre em janela própria, sem abas — como um app nativo.
      </Step>
    </div>
  );
}
