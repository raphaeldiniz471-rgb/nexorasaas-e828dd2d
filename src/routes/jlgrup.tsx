import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

export const Route = createFileRoute("/jlgrup")({
  head: () => ({
    meta: [
      { title: "JL GRUP — Moda urbana preto e dourado" },
      { name: "description", content: "Loja JL GRUP: camisetas, calças, tênis, relógios e bonés com estilo urbano." },
      { property: "og:title", content: "JL GRUP — Moda urbana" },
      { property: "og:description", content: "Moda urbana premium em preto e dourado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JLGrup,
});

type P = { id: string; name: string; price: number; cat: string; sizes: string[]; colors: string[]; icon: string };
const PRODUCTS: P[] = [
  { id: "cam", name: "Camiseta Oversized", price: 89.9, cat: "Camisetas", sizes: ["P", "M", "G", "GG"], colors: ["Preto", "Off-White", "Chumbo"], icon: "👕" },
  { id: "cal", name: "Calça Jeans Slim", price: 159.9, cat: "Calças", sizes: ["38", "40", "42", "44"], colors: ["Azul Escuro", "Preto"], icon: "👖" },
  { id: "ten", name: "Tênis Urbano", price: 299.9, cat: "Calçados", sizes: ["39", "40", "41", "42", "43"], colors: ["Preto/Ouro", "Branco"], icon: "👟" },
  { id: "rel", name: "Relógio Clássico", price: 249.9, cat: "Acessórios", sizes: ["Único"], colors: ["Dourado", "Preto"], icon: "⌚" },
  { id: "bon", name: "Boné Aba Curva", price: 69.9, cat: "Acessórios", sizes: ["Único"], colors: ["Preto Fosco"], icon: "🧢" },
];
const CATS = ["Todos", "Camisetas", "Calças", "Calçados", "Acessórios"];
const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
type Item = { key: string; p: P; size: string; color: string; qty: number };

const gold = "oklch(0.78 0.13 85)";
const S = { bg: "oklch(0.13 0 0)", card: "oklch(0.19 0 0)", line: "oklch(0.3 0 0)", text: "oklch(0.96 0 0)", mute: "oklch(0.7 0 0)" };

function JLGrup() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("Todos");
  const [sel, setSel] = useState<Record<string, { size: string; color: string }>>({});
  const [cart, setCart] = useState<Item[]>([]);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<"cart" | "form" | "done">("cart");
  const [form, setForm] = useState({ nome: "", end: "", pag: "PIX" });

  const list = useMemo(() => PRODUCTS.filter((p) => (cat === "Todos" || p.cat === cat) && p.name.toLowerCase().includes(q.toLowerCase())), [q, cat]);
  const total = cart.reduce((s, i) => s + i.p.price * i.qty, 0);
  const count = cart.reduce((s, i) => s + i.qty, 0);

  const add = (p: P) => {
    const o = sel[p.id] ?? { size: p.sizes[0], color: p.colors[0] };
    const key = `${p.id}-${o.size}-${o.color}`;
    setCart((c) => (c.some((i) => i.key === key) ? c.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i)) : [...c, { key, p, ...o, qty: 1 }]));
    setStep("cart"); setOpen(true);
  };
  const qty = (key: string, d: number) => setCart((c) => c.map((i) => (i.key === key ? { ...i, qty: i.qty + d } : i)).filter((i) => i.qty > 0));
  const chip = (on: boolean) => ({ border: `1px solid ${on ? gold : S.line}`, color: on ? S.bg : S.text, background: on ? gold : "transparent" });

  return (
    <div style={{ background: S.bg, color: S.text, minHeight: "100vh" }} className="font-sans">
      <header className="sticky top-0 z-20 flex items-center justify-between px-4 py-3 md:px-10" style={{ background: S.bg, borderBottom: `1px solid ${S.line}` }}>
        <span className="text-xl font-black tracking-[0.3em]" style={{ color: gold }}>JL GRUP</span>
        <button onClick={() => { setStep("cart"); setOpen(true); }} className="rounded-full px-4 py-2 text-sm font-semibold" style={chip(true)}>Carrinho ({count})</button>
      </header>

      <section className="px-4 py-14 text-center md:py-24" style={{ background: `radial-gradient(circle at 50% 0%, oklch(0.35 0.08 85 / .5), transparent 70%)` }}>
        <p className="text-xs tracking-[0.4em]" style={{ color: gold }}>COLEÇÃO URBANA</p>
        <h1 className="mt-3 text-4xl font-black md:text-6xl">Estilo que impõe presença</h1>
        <p className="mx-auto mt-4 max-w-md" style={{ color: S.mute }}>Peças selecionadas em preto e dourado para quem veste atitude.</p>
        <a href="#catalogo" className="mt-6 inline-block rounded-full px-6 py-3 font-bold" style={chip(true)}>Ver coleção</a>
      </section>

      <main id="catalogo" className="mx-auto max-w-6xl px-4 pb-20">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar produto..." className="w-full rounded-full px-5 py-3 outline-none" style={{ background: S.card, border: `1px solid ${S.line}`, color: S.text }} />
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {CATS.map((c) => <button key={c} onClick={() => setCat(c)} className="whitespace-nowrap rounded-full px-4 py-1.5 text-sm" style={chip(cat === c)}>{c}</button>)}
        </div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((p) => {
            const o = sel[p.id] ?? { size: p.sizes[0], color: p.colors[0] };
            const set = (k: "size" | "color", v: string) => setSel((s) => ({ ...s, [p.id]: { ...o, [k]: v } }));
            return (
              <article key={p.id} className="rounded-2xl p-5" style={{ background: S.card, border: `1px solid ${S.line}` }}>
                <div className="flex h-40 items-center justify-center rounded-xl text-7xl" style={{ background: "oklch(0.24 0.03 85)" }}>{p.icon}</div>
                <p className="mt-4 text-xs" style={{ color: gold }}>{p.cat}</p>
                <h3 className="text-lg font-bold">{p.name}</h3>
                <p className="text-xl font-black" style={{ color: gold }}>{brl(p.price)}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">{p.sizes.map((s) => <button key={s} onClick={() => set("size", s)} className="rounded-md px-2.5 py-1 text-xs" style={chip(o.size === s)}>{s}</button>)}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">{p.colors.map((c) => <button key={c} onClick={() => set("color", c)} className="rounded-md px-2.5 py-1 text-xs" style={chip(o.color === c)}>{c}</button>)}</div>
                <button onClick={() => add(p)} className="mt-4 w-full rounded-full py-2.5 font-bold" style={chip(true)}>Adicionar ao carrinho</button>
              </article>
            );
          })}
          {!list.length && <p style={{ color: S.mute }}>Nenhum produto encontrado.</p>}
        </div>
      </main>

      {open && (
        <div className="fixed inset-0 z-30 flex justify-end" style={{ background: "oklch(0 0 0 / .6)" }} onClick={() => setOpen(false)}>
          <aside onClick={(e) => e.stopPropagation()} className="flex h-full w-full max-w-sm flex-col p-5" style={{ background: S.card }}>
            <div className="flex justify-between"><h2 className="text-lg font-bold" style={{ color: gold }}>{step === "form" ? "Finalizar pedido" : step === "done" ? "Pedido confirmado" : "Seu carrinho"}</h2><button onClick={() => setOpen(false)}>✕</button></div>
            {step === "done" ? (
              <p className="mt-6" style={{ color: S.mute }}>Obrigado, {form.nome}! Seu pedido foi registrado com pagamento via {form.pag}.</p>
            ) : step === "form" ? (
              <div className="mt-4 flex flex-col gap-3">
                {(["nome", "end"] as const).map((k) => <input key={k} placeholder={k === "nome" ? "Nome completo" : "Endereço de entrega"} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="rounded-lg px-3 py-2" style={{ background: S.bg, border: `1px solid ${S.line}`, color: S.text }} />)}
                <div className="flex gap-2">{["PIX", "Cartão", "Boleto"].map((m) => <button key={m} onClick={() => setForm({ ...form, pag: m })} className="flex-1 rounded-lg py-2 text-sm" style={chip(form.pag === m)}>{m}</button>)}</div>
                <p className="font-bold">Total: <span style={{ color: gold }}>{brl(total)}</span></p>
                <button disabled={!form.nome || !form.end} onClick={() => { setStep("done"); setCart([]); }} className="rounded-full py-3 font-bold disabled:opacity-40" style={chip(true)}>Confirmar pedido</button>
              </div>
            ) : (
              <>
                <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
                  {!cart.length && <p style={{ color: S.mute }}>Carrinho vazio.</p>}
                  {cart.map((i) => (
                    <div key={i.key} className="flex items-center gap-3 rounded-lg p-3" style={{ border: `1px solid ${S.line}` }}>
                      <span className="text-3xl">{i.p.icon}</span>
                      <div className="flex-1 text-sm"><p className="font-semibold">{i.p.name}</p><p style={{ color: S.mute }}>{i.size} · {i.color}</p><p style={{ color: gold }}>{brl(i.p.price * i.qty)}</p></div>
                      <div className="flex items-center gap-2"><button onClick={() => qty(i.key, -1)}>−</button>{i.qty}<button onClick={() => qty(i.key, 1)}>+</button></div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 font-bold">Subtotal: <span style={{ color: gold }}>{brl(total)}</span></p>
                <button disabled={!cart.length} onClick={() => setStep("form")} className="mt-3 rounded-full py-3 font-bold disabled:opacity-40" style={chip(true)}>Finalizar pedido</button>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
