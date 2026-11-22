import publicar from "@/assets/areas/publicar.webp.asset.json";
import compartilhar from "@/assets/areas/compartilhar.webp.asset.json";
import dominios from "@/assets/areas/dominios.webp.asset.json";
import codigo from "@/assets/areas/codigo.webp.asset.json";
import conectores from "@/assets/areas/conectores.webp.asset.json";
import analises from "@/assets/areas/analises.webp.asset.json";
import carteira from "@/assets/areas/carteira.webp.asset.json";

const AREAS = {
  publicar: { img: publicar.url, title: "Publicação", sub: "Coloque seu projeto no ar com URL própria e SSL." },
  compartilhar: { img: compartilhar.url, title: "Compartilhar", sub: "Envie o link ou o QR Code para qualquer aparelho." },
  dominios: { img: dominios.url, title: "Domínios", sub: "Seu domínio → borda global segura → servidor." },
  codigo: { img: codigo.url, title: "Código", sub: "Arquivos reais do projeto, prontos para baixar." },
  conectores: { img: conectores.url, title: "Conectores", sub: "Pagamentos, banco, mensagens e nuvem num só lugar." },
  analises: { img: analises.url, title: "Análises", sub: "Acessos, contatos e desempenho dos seus projetos." },
  carteira: { img: carteira.url, title: "Carteira", sub: "Seus créditos e recargas." },
} as const;

export type AreaKey = keyof typeof AREAS;

export function AreaBanner({ area, compact = false }: { area: AreaKey; compact?: boolean }) {
  const a = AREAS[area];
  return (
    <div className={`relative w-full overflow-hidden rounded-2xl border border-border ${compact ? "aspect-[16/6]" : "aspect-[16/5]"}`}>
      <img src={a.img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-background/90 via-background/50 to-transparent" />
      <div className="relative flex h-full flex-col justify-end p-4 sm:p-6">
        <div className="text-lg font-semibold text-foreground sm:text-2xl">{a.title}</div>
        <div className="max-w-sm text-xs text-muted-foreground sm:text-sm">{a.sub}</div>
      </div>
    </div>
  );
}
