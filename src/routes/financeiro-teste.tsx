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
.ft{--bg:oklch(0.14 0.01 160);--card:oklch(0.19 0.015 160/.72);--line:oklch(0.5 0.08 160/.25);--fg:oklch(0.96 0.01 160);--mut:oklch(0.7 0.02 160);--acc:oklch(0.8 0.15 158);
background:linear-gradient(oklch(0.12 0.01 160/.82),oklch(0.12 0.01 160/.92)),var(--img) center/cover fixed,var(--bg);color:var(--fg);min-height:100vh;font-family:system-ui,sans-serif;display:flex;gap:16px;padding:16px}
.ft .c{background:var(--card);border:1px solid var(--line);border-radius:12px;backdrop-filter:blur(18px);padding:18px}
.ft aside{width:220px;flex-shrink:0;display:flex;flex-direction:column;gap:2px}
.ft aside button{all:unset;cursor:pointer;padding:8px 12px;border-radius:6px;color:var(--mut);font-size:13px;font-weight:500;transition:background .2s,color .2s}
.ft aside button:hover{color:var(--fg);background:oklch(0.3 0.03 160/.35)}
.ft aside button.on{background:oklch(0.3 0.03 160/.6);color:var(--fg);box-shadow:inset 2px 0 0 var(--acc)}
.ft main{flex:1;display:flex;flex-direction:column;gap:16px;min-width:0}
.ft .hero{padding:28px}
.ft h1{font-size:clamp(26px,3.5vw,40px);line-height:1.1;margin:6px 0;font-weight:500}
.ft .acc{color:var(--acc)}.ft .mut{color:var(--mut);font-size:13px}
.ft .g{display:grid;gap:16px}.ft .g3{grid-template-columns:repeat(auto-fit,minmax(200px,1fr))}
.ft .big{font-size:28px;font-weight:600;margin:6px 0}
.ft .btn{all:unset;cursor:pointer;height:34px;line-height:34px;padding:0 14px;border-radius:7px;font-size:13px;font-weight:500;color:var(--fg);background:oklch(0.8 0.15 158/.12);border:1px solid oklch(0.8 0.15 158/.4);transition:background .2s,border-color .2s}
.ft .btn:hover{background:oklch(0.8 0.15 158/.2);border-color:var(--acc)}
.ft .row{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)}
@media(max-width:800px){.ft{flex-direction:column}.ft aside{width:auto;flex-direction:row;overflow-x:auto}}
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
  const max = 400, pts = months.map((v, i) => `${(i / 11) * 100},${100 - (v / max) * 100}`).join(" ");
  return (
    <div className="ft" style={{ ["--img" as string]: `url(${hero})` }}>
      <style>{css}</style>
      <aside className="c">
        <strong style={{ padding: "8px 14px 16px", fontSize: 18 }}>Financeiro Teste</strong>
        {["Painel", "Transações", "Análises", "Investimentos", "Cartões", "Relatórios", "Configurações"].map((t) => (
          <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>
        ))}
      </aside>
      <main>
        <section className="hero c">
          <span className="mut">BOM DIA</span>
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
