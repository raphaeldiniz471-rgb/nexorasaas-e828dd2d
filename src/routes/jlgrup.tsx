import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import banner from "@/assets/jlgrup/banner.png.asset.json";
import fone from "@/assets/jlgrup/fone.jpg";
import smartwatch from "@/assets/jlgrup/smartwatch.jpg";
import caixa from "@/assets/jlgrup/caixa.jpg";
import bolsa from "@/assets/jlgrup/bolsa.jpg";
import tenis from "@/assets/jlgrup/tenis.jpg";
import relogio from "@/assets/jlgrup/relogio.jpg";
import oculos from "@/assets/jlgrup/oculos.jpg";
import airfryer from "@/assets/jlgrup/airfryer.jpg";
import garrafa from "@/assets/jlgrup/garrafa.jpg";

export const Route = createFileRoute("/jlgrup")({
  head: () => ({
    meta: [
      { title: "JL GRUP — A melhor loja para quem exige mais" },
      { name: "description", content: "Variedade, versatilidade e preços justos: eletrônicos, moda, casa e presentes na JL GRUP." },
      { property: "og:title", content: "JL GRUP — A melhor loja para quem exige mais" },
      { property: "og:description", content: "Variedade, versatilidade e preços justos. Tudo em um só lugar." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: JLGrup,
});

type P = { id: string; name: string; price: number; cat: string; img: string; opts: string[]; desc: string; isNew?: boolean };
const PRODUCTS: P[] = [
  { id: "fone", name: "Fone Over-Ear Bluetooth", price: 349.9, cat: "Eletrônicos", img: fone, opts: ["Preto"], desc: "Fone sem fio com almofadas acolchoadas." },
  { id: "watch", name: "Smartwatch Esportivo", price: 399.9, cat: "Eletrônicos", img: smartwatch, opts: ["Preto", "Dourado"], desc: "Relógio inteligente com pulseira de silicone.", isNew: true },
  { id: "caixa", name: "Caixa de Som Portátil", price: 279.9, cat: "Eletrônicos", img: caixa, opts: ["Preto"], desc: "Caixa bluetooth compacta para levar a qualquer lugar." },
  { id: "bolsa", name: "Bolsa de Couro Clássica", price: 459.9, cat: "Moda", img: bolsa, opts: ["Preto"], desc: "Bolsa estruturada com ferragens douradas.", isNew: true },
  { id: "tenis", name: "Tênis Urbano Branco", price: 299.9, cat: "Moda", img: tenis, opts: ["38", "39", "40", "41", "42", "43"], desc: "Tênis de couro branco para o dia a dia." },
  { id: "relogio", name: "Relógio Clássico", price: 249.9, cat: "Moda", img: relogio, opts: ["Dourado/Preto"], desc: "Relógio analógico com pulseira metálica." },
  { id: "oculos", name: "Óculos de Sol Tartaruga", price: 189.9, cat: "Moda", img: oculos, opts: ["Tartaruga"], desc: "Armação tartaruga com lentes escuras.", isNew: true },
  { id: "air", name: "Air Fryer Digital", price: 549.9, cat: "Casa", img: airfryer, opts: ["Preto"], desc: "Fritadeira sem óleo com painel digital." },
  { id: "garrafa", name: "Garrafa Térmica Inox", price: 119.9, cat: "Lifestyle", img: garrafa, opts: ["Preto fosco"], desc: "Mantém sua bebida na temperatura ideal.", isNew: true },
];
const CATS = ["Todos", "Eletrônicos", "Moda", "Casa", "Lifestyle"];
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Item = { key: string; p: P; opt: string; qty: number };

const gold = "oklch(0.78 0.13 85)";
const S = { bg: "oklch(0.12 0 0)", card: "oklch(0.17 0 0)", line: "oklch(0.28 0 0)", text: "oklch(0.97 0 0)", mute: "oklch(0.72 0 0)" };
const btn = (on: boolean) => ({ border: `1px solid ${on ? gold : S.line}`, color: on ? S.bg : S.text, background: on ? gold : "transparent" });

function JLGrup() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Todos");
  const [sort, setSort] = useState("rel");
  const [view, setView] = useState<P | null>(null);
  const [opt, setOpt] = useState("");
  const [cart, setCart] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"cart" | "form" | "done">("cart");
  const [form, setForm] = useState({ nome: "", email: "", tel: "", end: "", pag: "PIX" });
  const [toast, setToast] = useState("");

  useEffect(() => { try { const c = localStorage.getItem("jl-cart"); if (c) setCart(JSON.parse(c)); } catch {} }, []);
  useEffect(() => { localStorage.setItem("jl-cart", JSON.stringify(cart)); }, [cart]);

  const list = useMemo(() => {
    const l = PRODUCTS.filter((p) => (cat === "Todos" || p.cat === cat) && (p.name + p.desc).toLowerCase().includes(q.toLowerCase()));
    if (sort === "asc") l.sort((a, b) => a.price - b.price);
    if (sort === "desc") l.sort((a, b) => b.price - a.price);
    if (sort === "new") l.sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew));
    return l;
  }, [q, cat, sort]);
  const total = cart.reduce((s, i) => s + i.p.price * i.qty, 0);
  const count = cart.reduce((s, i) => s + i.qty, 0);

  const add = (p: P, o = p.opts[0]) => {
    const key = `${p.id}-${o}`;
    setCart((c) => (c.some((i) => i.key === key) ? c.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i)) : [...c, { key, p, opt: o, qty: 1 }]));
    setToast(`${p.name} adicionado ao carrinho`); setTimeout(() => setToast(""), 2000);
  };
  const qty = (key: string, d: number) => setCart((c) => c.map((i) => (i.key === key ? { ...i, qty: i.qty + d } : i)).filter((i) => i.qty > 0));
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  const openP = (p: P) => { setView(p); setOpt(p.opts[0]); };

  const Card = ({ p }: { p: P }) => (
    <article className="group overflow-hidden rounded-2xl transition hover:-translate-y-1" style={{ background: S.card, border: `1px solid ${S.line}` }}>
      <button onClick={() => openP(p)} className="block aspect-square w-full overflow-hidden">
        <img src={p.img} alt={p.name} loading="lazy" width={816} height={816} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
      </button>
      <div className="p-4">
        <p className="text-[11px] tracking-widest" style={{ color: gold }}>{p.cat.toUpperCase()}{p.isNew ? " · NOVO" : ""}</p>
        <h3 className="mt-1 line-clamp-1 font-semibold">{p.name}</h3>
        <p className="mt-1 text-lg font-black">{brl(p.price)}</p>
        <button onClick={() => add(p)} className="mt-3 w-full rounded-full py-2 text-sm font-bold" style={btn(true)}>Adicionar</button>
      </div>
    </article>
  );
  const Section = ({ id, title, items }: { id?: string; title: string; items: P[] }) => (
    <section id={id} className="mx-auto max-w-6xl px-4 py-10">
      <h2 className="mb-5 text-2xl font-black md:text-3xl">{title}</h2>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">{items.map((p) => <Card key={p.id} p={p} />)}</div>
    </section>
  );

  return (
    <div style={{ background: S.bg, color: S.text, minHeight: "100vh" }} className="font-sans">
      <div className="py-2 text-center text-xs tracking-wide" style={{ background: gold, color: S.bg }}>Variedade, versatilidade e preços justos</div>
      <header className="sticky top-0 z-20 px-4 py-3 md:px-10" style={{ background: S.bg, borderBottom: `1px solid ${S.line}` }}>
        <div className="mx-auto flex max-w-6xl items-center gap-3">
          <span className="text-lg font-black tracking-[0.25em] md:text-xl" style={{ color: gold }}>JL GRUP</span>
          <input value={q} onChange={(e) => { setQ(e.target.value); go("catalogo"); }} placeholder="Buscar produtos..." className="hidden flex-1 rounded-full px-4 py-2 text-sm outline-none md:block" style={{ background: S.card, border: `1px solid ${S.line}`, color: S.text }} />
          <button onClick={() => { setStep("cart"); setOpen(true); }} className="ml-auto rounded-full px-4 py-2 text-sm font-semibold" style={btn(true)}>Carrinho ({count})</button>
        </div>
        <nav className="mx-auto mt-3 flex max-w-6xl gap-2 overflow-x-auto">
          {CATS.map((c) => <button key={c} onClick={() => { setCat(c); go("catalogo"); }} className="whitespace-nowrap rounded-full px-3 py-1 text-xs" style={btn(cat === c)}>{c}</button>)}
        </nav>
      </header>

      <section className="relative overflow-hidden" style={{ background: "oklch(0.08 0 0)" }}>
        <img src={banner.url} alt="Produtos JL GRUP em vitrine escura com iluminação dourada" className="h-[420px] w-full object-cover object-center md:h-auto md:aspect-[1920/720]" />
        <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center" style={{ background: "radial-gradient(ellipse at center, oklch(0 0 0 / .55) 0%, transparent 60%)" }}>
          <h1 className="max-w-xl text-3xl font-black leading-tight md:text-5xl">A MELHOR LOJA PARA QUEM EXIGE MAIS.</h1>
          <p className="mt-4 max-w-md text-sm md:text-base" style={{ color: S.mute }}>Variedade, versatilidade e preços justos. Tudo o que você procura, em um só lugar.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button onClick={() => go("catalogo")} className="rounded-full px-6 py-3 font-bold" style={btn(true)}>Explorar produtos</button>
            <button onClick={() => go("ofertas")} className="rounded-full px-6 py-3 font-semibold" style={{ border: `1px solid ${S.text}`, color: S.text }}>Ver ofertas</button>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="mb-5 text-2xl font-black md:text-3xl">Categorias em destaque</h2>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {[["Eletrônicos", fone], ["Moda", bolsa], ["Casa", airfryer], ["Lifestyle", garrafa]].map(([c, img]) => (
            <button key={c} onClick={() => { setCat(c); go("catalogo"); }} className="group relative aspect-[4/5] overflow-hidden rounded-2xl">
              <img src={img} alt={c} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
              <span className="absolute inset-x-0 bottom-0 p-4 text-left text-lg font-bold" style={{ background: "linear-gradient(transparent, oklch(0 0 0 / .8))" }}>{c}</span>
            </button>
          ))}
        </div>
      </section>

      <Section title="Mais procurados" items={PRODUCTS.slice(0, 4)} />
      <section id="ofertas" className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="text-2xl font-black md:text-3xl">Ofertas da JL GRUP</h2>
        <p className="mt-3 rounded-2xl p-6 text-sm" style={{ background: S.card, border: `1px solid ${S.line}`, color: S.mute }}>Nenhuma oferta ativa no momento. As promoções aparecem aqui somente quando forem reais.</p>
      </section>
      <Section title="Novidades" items={PRODUCTS.filter((p) => p.isNew)} />

      <main id="catalogo" className="mx-auto max-w-6xl px-4 py-10">
        <h2 className="mb-4 text-2xl font-black md:text-3xl">Escolhas para o seu dia a dia</h2>
        <div className="flex flex-col gap-3 md:flex-row">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nome ou descrição..." className="flex-1 rounded-full px-5 py-3 outline-none" style={{ background: S.card, border: `1px solid ${S.line}`, color: S.text }} />
          <select value={sort} onChange={(e) => setSort(e.target.value)} className="rounded-full px-4 py-3" style={{ background: S.card, border: `1px solid ${S.line}`, color: S.text }}>
            <option value="rel">Relevância</option><option value="asc">Menor preço</option><option value="desc">Maior preço</option><option value="new">Novidades</option>
          </select>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">{list.map((p) => <Card key={p.id} p={p} />)}</div>
        {!list.length && <p className="mt-6" style={{ color: S.mute }}>Nenhum produto encontrado.</p>}
      </main>

      <section className="px-4 py-14 text-center" style={{ borderTop: `1px solid ${S.line}`, borderBottom: `1px solid ${S.line}` }}>
        <div className="mx-auto grid max-w-4xl gap-6 md:grid-cols-3">
          {[["Variedade", "Eletrônicos, moda, casa e presentes em um só lugar."], ["Versatilidade", "Produtos para trabalho, lazer e o dia a dia."], ["Preços justos", "Valores claros, sem surpresas no checkout."]].map(([t, d]) => (
            <div key={t}><h3 className="text-xl font-black" style={{ color: gold }}>{t}</h3><p className="mt-2 text-sm" style={{ color: S.mute }}>{d}</p></div>
          ))}
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-4 py-10 text-sm" style={{ color: S.mute }}>
        <p className="font-black tracking-[0.25em]" style={{ color: gold }}>JL GRUP</p>
        <p className="mt-2">A melhor loja para quem exige mais.</p>
        <p className="mt-4 text-xs">Imagens ilustrativas geradas por IA.</p>
      </footer>

      {view && (
        <div className="fixed inset-0 z-40 flex items-end justify-center md:items-center" style={{ background: "oklch(0 0 0 / .7)" }} onClick={() => setView(null)}>
          <div onClick={(e) => e.stopPropagation()} className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl md:grid md:grid-cols-2 md:rounded-3xl" style={{ background: S.card }}>
            <img src={view.img} alt={view.name} className="aspect-square w-full object-cover" />
            <div className="p-6">
              <button onClick={() => setView(null)} className="float-right" aria-label="Fechar">✕</button>
              <p className="text-xs tracking-widest" style={{ color: gold }}>{view.cat.toUpperCase()}</p>
              <h2 className="mt-1 text-2xl font-black">{view.name}</h2>
              <p className="mt-2 text-2xl font-black" style={{ color: gold }}>{brl(view.price)}</p>
              <p className="mt-3 text-sm" style={{ color: S.mute }}>{view.desc}</p>
              <div className="mt-4 flex flex-wrap gap-2">{view.opts.map((o) => <button key={o} onClick={() => setOpt(o)} className="rounded-md px-3 py-1 text-xs" style={btn(opt === o)}>{o}</button>)}</div>
              <div className="mt-5 flex gap-2">
                <button onClick={() => add(view, opt)} className="flex-1 rounded-full py-3 text-sm font-bold" style={btn(false)}>Adicionar ao carrinho</button>
                <button onClick={() => { add(view, opt); setView(null); setStep("form"); setOpen(true); }} className="flex-1 rounded-full py-3 text-sm font-bold" style={btn(true)}>Comprar agora</button>
              </div>
              <p className="mt-4 text-xs" style={{ color: S.mute }}>Pagamento via PIX ou cartão. Trocas em até 7 dias após o recebimento.</p>
            </div>
          </div>
        </div>
      )}

      {open && (
        <div className="fixed inset-0 z-40 flex justify-end" style={{ background: "oklch(0 0 0 / .6)" }} onClick={() => setOpen(false)}>
          <aside onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-sm flex-col p-5" style={{ background: S.card }}>
            <div className="flex justify-between"><h2 className="text-lg font-bold" style={{ color: gold }}>{step === "form" ? "Finalizar pedido" : step === "done" ? "Pedido recebido" : "Seu carrinho"}</h2><button onClick={() => setOpen(false)} aria-label="Fechar">✕</button></div>
            {step === "done" ? (
              <p className="mt-6 text-sm" style={{ color: S.mute }}>Obrigado, {form.nome}! Recebemos seu pedido ({form.pag}). O pagamento online ainda não está ativo — entraremos em contato para concluir.</p>
            ) : step === "form" ? (
              <div className="mt-4 flex flex-col gap-3 overflow-y-auto">
                {([["nome", "Nome completo"], ["email", "E-mail"], ["tel", "Telefone"], ["end", "Endereço de entrega"]] as const).map(([k, l]) => <input key={k} placeholder={l} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="rounded-lg px-3 py-2" style={{ background: S.bg, border: `1px solid ${S.line}`, color: S.text }} />)}
                <div className="flex gap-2">{["PIX", "Crédito", "Débito"].map((m) => <button key={m} onClick={() => setForm({ ...form, pag: m })} className="flex-1 rounded-lg py-2 text-sm" style={btn(form.pag === m)}>{m}</button>)}</div>
                <p className="font-bold">Total: <span style={{ color: gold }}>{brl(total)}</span></p>
                <button disabled={!form.nome || !form.email.includes("@") || !form.end || !cart.length} onClick={() => { setStep("done"); setCart([]); }} className="rounded-full py-3 font-bold disabled:opacity-40" style={btn(true)}>Enviar pedido</button>
              </div>
            ) : (
              <>
                <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
                  {!cart.length && <div className="text-sm" style={{ color: S.mute }}>Carrinho vazio. <button className="underline" onClick={() => { setOpen(false); go("catalogo"); }}>Continuar comprando</button></div>}
                  {cart.map((i) => (
                    <div key={i.key} className="flex items-center gap-3 rounded-lg p-2" style={{ border: `1px solid ${S.line}` }}>
                      <img src={i.p.img} alt={i.p.name} className="h-14 w-14 rounded-md object-cover" />
                      <div className="flex-1 text-sm"><p className="font-semibold">{i.p.name}</p><p style={{ color: S.mute }}>{i.opt}</p><p style={{ color: gold }}>{brl(i.p.price * i.qty)}</p></div>
                      <div className="flex items-center gap-2"><button onClick={() => qty(i.key, -1)}>−</button>{i.qty}<button onClick={() => qty(i.key, 1)}>+</button></div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 font-bold">Subtotal: <span style={{ color: gold }}>{brl(total)}</span></p>
                <button disabled={!cart.length} onClick={() => setStep("form")} className="mt-3 rounded-full py-3 font-bold disabled:opacity-40" style={btn(true)}>Finalizar pedido</button>
              </>
            )}
          </aside>
        </div>
      )}

      {toast && <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full px-5 py-2 text-sm font-semibold" style={btn(true)}>{toast}</div>}
    </div>
  );
}
