/** Constant script: renders only native DOM/SVG from validated binding metadata. No AI code executes. */
import { computeSynthesis } from "./synthesis-data";
export const SYNTHESIS_RUNTIME = `(${function () {
  "use strict";
  const node = document.getElementById("nx-data");
  if (!node) return;
  let M: { mode: string; synthesis: { bindings: import("./synthesis").FreeBinding[]; options: Record<string, string[]>; labels?: Record<string, string> }; project: { key: string; entities: Array<{ slug: string; label: string; title: string | null }> } }; try { M = JSON.parse(node.textContent || ""); } catch { return; }
  if (M.mode !== "runtime_local" || !M.synthesis || !M.project || !/^[a-z0-9_-]{1,64}$/.test(M.project.key)) return;
  const S = M.synthesis, NS = "nxu:" + M.project.key + ":";
  const range = { from: "", to: "", search: "" };
  const compute = COMPUTE_PLACEHOLDER;
  const bindings = new Map(S.bindings.map((b: { id: string }) => [b.id, b]));
  const mounts = [...document.querySelectorAll<HTMLElement>("[data-nu-bind]")];
  const options: Record<string, string[]> = S.options || {};
  const fmt = (v: number | null, format: string) => v === null ? "—" : format === "money" ? (v / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }) : format === "percent" ? v.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%" : v.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  function el(tag: string, text = "", attrs: Record<string, string> = {}) {
    const e = document.createElement(tag); e.textContent = text; for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); return e;
  }
  function svgEl(tag: string, attrs: Record<string, string>, text = "") {
    const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); e.textContent = text; return e;
  }
  const color = (i: number) => i === 0 ? "var(--nu-primary)" : `color-mix(in oklab,var(--nu-primary) ${Math.max(20, 75 - i * 12)}%,var(--nu-fg))`;
  let localSnapshot: Record<string, any[]> | null = null;
  function read() {
    if (localSnapshot) return localSnapshot;
    const data: Record<string, any[]> = {};
    for (const en of M.project.entities || []) {
      try { const rows = JSON.parse(localStorage.getItem(NS + "rec:" + en.slug) || "[]"); data[en.slug] = Array.isArray(rows) ? rows.slice(-500) : []; } catch { data[en.slug] = []; }
    }
    return data;
  }
  function graph(m: HTMLElement, b: any, result: any) {
    if (result.error) { m.appendChild(el("p", "Dados numéricos inválidos: gráfico não calculado.", { class: "nu-empty" })); return; }
    const svg = svgEl("svg", { viewBox: "0 0 640 230", role: "img", "aria-label": b.label, class: "nuf-chart" });
    svg.appendChild(svgEl("title", {}, b.label));
    const all = result.series.flatMap((s: any) => s.points.map((p: any) => p.value)), high = Math.max(1, ...all), low = Math.min(0, ...all), spread = high - low;
    const y = (n: number) => 190 - ((n - low) / spread) * 155;
    for (let i = 0; i <= 4; i++) {
      const n = low + (spread * i) / 4, yy = y(n);
      svg.appendChild(svgEl("line", { x1: "76", x2: "622", y1: String(yy), y2: String(yy), stroke: "var(--nu-line)", "stroke-dasharray": "3 4" }));
      svg.appendChild(svgEl("text", { x: "68", y: String(yy + 4), "text-anchor": "end", fill: "var(--nu-muted)", "font-size": "11" }, fmt(n, b.format)));
    }
    result.series.forEach((s: any, si: number) => {
      if (!s.points.length) return;
      const points = s.points.map((p: any, i: number) => [s.points.length === 1 ? 350 : 76 + (i / (s.points.length - 1)) * 546, y(p.value)]);
      const d = points.map((p: number[], i: number) => `${i ? "L" : "M"}${p[0]},${p[1]}`).join(" ");
      if (b.kind === "area") svg.appendChild(svgEl("path", { d: d + ` L${points[points.length - 1][0]},${y(0)} L${points[0][0]},${y(0)} Z`, fill: color(si), opacity: ".1" }));
      svg.appendChild(svgEl("path", { d, fill: "none", stroke: color(si), "stroke-width": "2.5", "stroke-linejoin": "round" }));
      points.forEach((p: number[], i: number) => { const c = svgEl("circle", { cx: String(p[0]), cy: String(p[1]), r: "3", fill: color(si) }); c.appendChild(svgEl("title", {}, `${s.points[i].label}: ${fmt(s.points[i].value, b.format)}`)); svg.appendChild(c); });
      const legend = el("small", S.labels?.[s.label.replace(" · ", ".")] || s.label, { class: "nuf-legend" }); legend.style.color = color(si); m.appendChild(legend);
      const labels = s.points.length < 7 ? s.points : s.points.filter((_: any, i: number) => i % Math.ceil(s.points.length / 6) === 0);
      if (!si) labels.forEach((p: any) => { const i = s.points.indexOf(p), x = s.points.length === 1 ? 350 : 76 + (i / (s.points.length - 1)) * 546; svg.appendChild(svgEl("text", { x: String(x), y: "215", "text-anchor": "middle", fill: "var(--nu-muted)", "font-size": "11" }, p.label.slice(5).split("-").reverse().join("/"))); });
    });
    m.appendChild(svg);
    if (result.empty) m.appendChild(el("p", "Sem registros neste período. O gráfico aparecerá com seus dados.", { class: "nu-empty" }));
  }
  function refresh() {
    const data = read();
    for (const m of mounts) {
      const b: any = bindings.get(m.dataset.nuBind || ""); if (!b || ["search", "period", "export"].includes(b.kind)) continue;
      m.replaceChildren(); const r = compute(b, data, options, range);
      if (b.kind === "metric") {
        const dl = el("dl", "", { class: "nu-metrics nuf-metric" }), box = el("div"); box.appendChild(el("dt", b.label)); box.appendChild(el("dd", fmt(r.value, b.format), { "data-nu-value": b.id })); dl.appendChild(box); m.appendChild(dl);
        m.appendChild(el("small", r.error ? "Não calculado: valor inválido." : b.denominator && r.value === null ? "Sem base para calcular a taxa." : r.empty ? "Sem registros no período" : "Calculado dos registros", { class: "nu-empty" })); continue;
      }
      m.appendChild(el("h3", b.label));
      if (["line", "area"].includes(b.kind)) { graph(m, b, r); continue; }
      if (["bars", "donut", "funnel"].includes(b.kind)) {
        if (r.error || r.groups.some((g: any) => g.value < 0)) { m.appendChild(el("p", "Distribuição não calculada: valores inválidos.", { class: "nu-empty" })); continue; }
        const sum = r.groups.reduce((a: number, g: any) => a + g.value, 0);
        if (b.kind === "donut") {
          const svg = svgEl("svg", { viewBox: "0 0 240 210", role: "img", "aria-label": b.label, class: "nuf-donut" }); svg.appendChild(svgEl("title", {}, b.label));
          svg.appendChild(svgEl("circle", { cx: "120", cy: "96", r: "66", fill: "none", stroke: "var(--nu-line)", "stroke-width": "19" })); let offset = 0;
          r.groups.forEach((g: any, i: number) => { if (!sum || !g.value) return; const pct = (g.value / sum) * 100; const circle = svgEl("circle", { cx: "120", cy: "96", r: "66", fill: "none", stroke: color(i), "stroke-width": "19", pathLength: "100", "stroke-dasharray": `${pct} ${100 - pct}`, "stroke-dashoffset": String(-offset), transform: "rotate(-90 120 96)" }); circle.appendChild(svgEl("title", {}, g.label + ": " + fmt(g.value, b.format))); svg.appendChild(circle); offset += pct; });
          svg.appendChild(svgEl("text", { x: "120", y: "100", "text-anchor": "middle", fill: "var(--nu-fg)", "font-size": "24", "font-weight": "700" }, fmt(sum, b.format))); m.appendChild(svg);
        }
        const groups = el("div", "", { class: b.kind === "funnel" ? "nuf-funnel" : "nuf-groups" });
        r.groups.forEach((g: any, i: number) => { const item = el("div", "", { class: "nuf-group" }); item.style.setProperty("--nuf-color", color(i)); item.appendChild(el("span", g.label)); item.appendChild(el("strong", fmt(g.value, b.format))); if (b.kind === "bars") { const bar = el("progress", "", { max: String(Math.max(1, ...r.groups.map((x: any) => x.value))), value: String(g.value), "aria-label": g.label }); item.appendChild(bar); } groups.appendChild(item); }); m.appendChild(groups);
        if (r.empty) m.appendChild(el("p", "Nenhum registro neste período.", { class: "nu-empty" })); continue;
      }
      if (b.kind === "activity") {
        if (!r.activity.length) m.appendChild(el("p", "Nenhuma atividade recente. Seus registros aparecerão aqui.", { class: "nu-empty" }));
        const ul = el("ul", "", { class: "nuf-activity" });
        r.activity.forEach((a: any) => { const en = (M.project.entities || []).find((e: any) => e.slug === a.entity), row = (data[a.entity] || []).find((r: any) => r.id === a.id), title = row && en?.title ? String(row.v[en.title] ?? a.id) : a.id; ul.appendChild(el("li", `${en?.label || a.entity} · ${title}`)); }); m.appendChild(ul);
      }
    }
  }
  for (const m of mounts) {
    const b: any = bindings.get(m.dataset.nuBind || ""); if (!b) continue;
    if (b.kind === "search") { m.replaceChildren(); const input = el("input", "", { type: "search", "aria-label": b.label, placeholder: b.label }) as HTMLInputElement; input.oninput = () => { range.search = input.value.slice(0, 200); refresh(); }; m.appendChild(input); }
    if (b.kind === "period") { m.replaceChildren(); const label = el("label", b.label), from = el("input", "", { type: "date", "aria-label": "Início do período" }) as HTMLInputElement, to = el("input", "", { type: "date", "aria-label": "Fim do período" }) as HTMLInputElement; const change = () => { const invalid = !!(from.value && to.value && from.value > to.value); to.setCustomValidity(invalid ? "A data final deve ser posterior à inicial." : ""); if (invalid) { to.reportValidity(); return; } range.from = from.value; range.to = to.value; refresh(); }; from.onchange = to.onchange = change; label.append(from, to); m.appendChild(label); }
    if (b.kind === "export") { m.replaceChildren(); const button = el("button", b.label, { type: "button" }); button.onclick = () => { const data = read(); const csv = ["Indicador;Valor", ...S.bindings.filter((x: any) => x.kind === "metric").map((x: any) => { const r = compute(x, data, options, range); const cell = (v: string) => `"${(/^[=+@-]/.test(v) ? "'" : "") + v.replace(/"/g, '""')}"`; return cell(x.label) + ";" + cell(fmt(r.value, x.format)); })].join("\r\n"); const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" })), a = el("a", "", { href: url, download: "indicadores.csv" }); a.click(); URL.revokeObjectURL(url); }; m.appendChild(button); }
  }
  document.addEventListener("nx-universal-change", event => { const detail = (event as CustomEvent).detail; if (detail?.key !== M.project.key) return; localSnapshot = detail.records; refresh(); });
  window.addEventListener("storage", e => { if (!e.key || e.key.startsWith(NS)) { localSnapshot = null; refresh(); } });
  refresh(); document.documentElement.setAttribute("data-nu-synthesis", "ready");
}.toString().replace("COMPUTE_PLACEHOLDER", computeSynthesis.toString())})();`;
// Placeholder is replaced with our own pure function at compile time, never with model text.
declare const COMPUTE_PLACEHOLDER: typeof computeSynthesis;
export const SYNTHESIS_CSS = `.nu-free{min-width:0}.nu-free *{min-width:0;box-sizing:border-box}.nu-free h1{font-size:clamp(1.4rem,3vw,2rem);line-height:1.2}.nu-free h3{font-size:1rem;margin:0 0 18px}.nu-free p{color:var(--nu-muted)}.nu-free [data-nu-bind]{min-width:0}.nuf-chart{display:block;width:100%;height:auto;min-height:150px}.nuf-legend{display:inline-block;margin:0 16px 8px 0}.nuf-donut{display:block;width:min(100%,260px);margin:auto}.nuf-metric{display:block}.nuf-metric dd{font-size:clamp(1.05rem,1.65vw,1.7rem);white-space:nowrap;letter-spacing:-.025em}.nuf-metric .nu-empty{font-size:.75rem}.nuf-groups{display:grid;gap:12px}.nuf-group{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;border-top:3px solid var(--nuf-color);padding:10px 2px}.nuf-group progress{grid-column:1/-1;width:100%;accent-color:var(--nuf-color)}.nuf-funnel{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(90px,1fr);gap:14px;overflow:auto}.nuf-funnel .nuf-group{display:flex;flex-direction:column;text-align:center}.nuf-activity{padding-left:20px}.nuf-activity li{padding:10px 0;border-bottom:1px solid var(--nu-line)}.nu-free [data-nu-bind] input{max-width:100%}.nu-free [data-nu-bind] label{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.nu-free [data-nu-bind] input[type=date]{width:auto;min-height:44px}.nu-free .nu-empty{font-size:.8rem;color:var(--nu-muted)}@media(max-width:700px){.nuf-funnel{grid-auto-columns:minmax(95px,1fr)}.nuf-chart{min-height:130px}}`;
