import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import hero from "@/assets/financeiro-teste/hero.jpg";

export const Route = createFileRoute("/financeiro-teste")({
  head: () => ({
    meta: [
      { title: "Financeiro Teste — Painel financeiro" },
      { name: "description", content: "Painel financeiro com saldo, receitas, investimentos e transações." },
      { property: "og:title", content: "Financeiro Teste — Painel financeiro" },
      { property: "og:description", content: "Painel financeiro com saldo, receitas, investimentos e transações." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

const css = `
.ft{--bg:oklch(0.14 0.01 160);--card:oklch(0.16 0.015 160/.08);--line:oklch(0.7 0.1 160/.14);--fg:oklch(0.97 0.01 160);--mut:oklch(0.8 0.02 160);--acc:oklch(0.8 0.15 158);
position:relative;isolation:isolate;color:var(--fg);min-height:100vh;font-family:system-ui,sans-serif;padding:14px 16px 32px}
.ft:before{content:"";position:fixed;inset:0;z-index:-1;background:linear-gradient(180deg,oklch(0.1 0.01 160/.05),oklch(0.1 0.01 160/.25) 55%,oklch(0.1 0.01 160/.5)),var(--img) center top/cover no-repeat,var(--bg)}
.ft .c{background:var(--card);border:1px solid var(--line);border-radius:12px;backdrop-filter:blur(3px);padding:18px;text-shadow:0 1px 14px oklch(0.1 0.01 160/.55)}
.ft .top{display:flex;align-items:center;gap:12px;position:relative;z-index:20}
.ft .burger{all:unset;cursor:pointer;width:32px;height:32px;display:grid;place-items:center;border-radius:8px;opacity:.85}
.ft .burger span{display:block;width:16px;height:1.5px;background:var(--fg);box-shadow:0 5px 0 var(--fg),0 -5px 0 var(--fg)}
.ft .menu{position:absolute;top:44px;left:0;width:240px;display:flex;flex-direction:column;gap:2px;padding:8px;transform-origin:top;animation:ftd .2s ease}
@keyframes ftd{from{opacity:0;transform:scaleY(.9)}to{opacity:1;transform:none}}
.ft .menu{background:oklch(0.14 0.015 160/.92);backdrop-filter:blur(16px)}
.ft .menu button{all:unset;cursor:pointer;padding:9px 12px;border-radius:6px;color:var(--mut);font-size:13px;font-weight:500}
.ft .menu button:hover{color:var(--fg);background:oklch(0.3 0.03 160/.35)}
.ft .menu button.on{background:oklch(0.3 0.03 160/.6);color:var(--fg);box-shadow:inset 2px 0 0 var(--acc)}
.ft main{max-width:1200px;margin:0 auto;display:flex;flex-direction:column;gap:16px;min-width:0}
.ft .hero{padding:48px 4px 24px;text-shadow:0 2px 24px oklch(0.1 0.01 160/.7)}
.ft .tag{letter-spacing:.35em;font-size:10px;color:var(--mut);text-transform:uppercase}
.ft h1{font-size:clamp(30px,5vw,52px);line-height:1.05;margin:8px 0;font-weight:400;letter-spacing:-.02em}
.ft .acc{color:var(--acc)}.ft .mut{color:var(--mut);font-size:13px}
.ft .g{display:grid;gap:16px}.ft .g3{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
.ft .big{font-size:26px;font-weight:500;margin:6px 0}
.ft .btn{all:unset;cursor:pointer;height:34px;line-height:34px;padding:0 14px;border-radius:7px;font-size:13px;font-weight:500;color:var(--fg);background:oklch(0.8 0.15 158/.12);border:1px solid oklch(0.8 0.15 158/.4);transition:background .2s,border-color .2s}
.ft .btn:hover{background:oklch(0.8 0.15 158/.2);border-color:var(--acc)}
.ft .row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)}
`;

const tx = [
  ["Stripe", "Pagamento recebido", "+ R$ 12.480"],
  ["Figma", "Assinatura de software", "- R$ 150"],
  ["Notion", "Plano equipe", "- R$ 300"],
  ["Brex", "Pagamento cartão", "- R$ 2.140"],
];
const months = [120, 150, 210, 170, 230, 280, 300, 340, 330, 370, 360, 390];

function Page() {
  const [tab, setTab] = useState("Painel");
  const [open, setOpen] = useState(false);
  const max = 400, pts = months.map((v, i) => `${(i / 11) * 100},${100 - (v / max) * 100}`).join(" ");
  return (
    <div className="ft" style={{ ["--img" as string]: `url(${hero})` }}>
      <style>{css}</style>
      <main>
        <div className="top">
          <button className="burger" aria-label="Abrir menu" aria-expanded={open} onClick={() => setOpen(!open)}><span /></button>
          <strong style={{ fontSize: 15, fontWeight: 500 }}>Financeiro Teste</strong>
          {open && (
            <nav className="menu c">
              {["Painel", "Transações", "Análises", "Investimentos", "Cartões", "Relatórios", "Configurações"].map((t) => (
                <button key={t} className={tab === t ? "on" : ""} onClick={() => { setTab(t); setOpen(false); }}>{t}</button>
              ))}
            </nav>
          )}
        </div>
        <section className="hero">
          <div className="tag">Disciplina · Constância · Liberdade</div>
          <div className="mut" style={{ marginTop: 18 }}>BOM DIA</div>
          <h1>Seu dinheiro se move<br /><span className="acc">de outro jeito</span> aqui.</h1>
          <span className="mut">Ferramentas inteligentes. Visão clara. Futuro financeiro melhor.</span>
        </section>
        <div className="g g3">
          {[["Saldo total", "R$ 284.530", "+12,4%"], ["Receita mensal", "R$ 48.320", "+8,1%"], ["Investimentos ativos", "R$ 176.210", "+14,6%"]].map(([l, v, p]) => (
            <div key={l} className="c"><div className="mut">{l}</div><div className="big">{v}</div><div className="acc mut">▲ {p}</div></div>
          ))}
        </div>
        <div className="g" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}>
          <div className="c">
            <div className="mut">Crescimento do patrimônio</div><div className="big">R$ 284.530</div>
            <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ width: "100%", height: 180 }}>
              <polyline points={pts} fill="none" stroke="var(--acc)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
            </svg>
          </div>
          <div className="c">
            <strong>Transações recentes</strong>
            {tx.map(([n, d, v]) => (
              <div key={n} className="row"><div>{n}<div className="mut">{d}</div></div><div className={v.startsWith("+") ? "acc" : ""}>{v}</div></div>
            ))}
          </div>
        </div>
        <div className="c" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div><strong>Copiloto financeiro</strong><div className="mut">Dicas e respostas sobre o seu dinheiro.</div></div>
          <button className="btn">Perguntar à IA →</button>
        </div>
      </main>
    </div>
  );
}
