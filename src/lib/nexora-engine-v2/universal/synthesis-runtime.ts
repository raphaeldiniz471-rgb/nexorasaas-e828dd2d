/** Constant script: renders only native DOM/SVG from validated binding metadata. No AI code executes. */
import { computeSynthesis } from "./synthesis-data";
export const SYNTHESIS_RUNTIME = `(${function () {
  "use strict";
  const node = document.getElementById("nx-data");
  if (!node) return;
  let M: { universal?: any; mode: string; synthesis: { bindings: import("./synthesis").FreeBinding[]; options: Record<string, string[]>; labels?: Record<string, string> }; project: { key: string; entities: Array<{ slug: string; label: string; title: string | null; money?: string[] }> } }; try { M = JSON.parse(node.textContent || ""); } catch { return; }
  const canonical = M.universal?.mode === "canonical_store";
  if (canonical) M = M.universal;
  const store = () => (window as unknown as { nxStore?: { list: (s: string) => any[] } }).nxStore;
  if ((M.mode !== "runtime_local" && !canonical) || !M.synthesis || !M.project || !/^[a-z0-9_-]{1,64}$/.test(M.project.key)) return;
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
    if (canonical) {
      const data: Record<string, any[]> = {};
      for (const en of M.project.entities || []) data[en.slug] = (store()?.list(en.slug) || []).map(r => {
        const v = { ...r }; for (const field of en.money || []) if (typeof v[field] === "number") v[field] = Math.round(v[field] * 100);
        return { id: r.id, at: Date.parse(r.created_at || "") || 0, v };
      });
      return data;
    }
    if (localSnapshot) return localSnapshot;
    const data: Record<string, any[]> = {};
    for (const en of M.project.entities || []) {
      try { const rows = JSON.parse(localStorage.getItem(NS + "rec:" + en.slug) || "[]"); data[en.slug] = Array.isArray(rows) ? rows.slice(-500) : []; } catch { data[en.slug] = []; }
    }
    return data;
  }
  // Neutral strokes on a 24px grid; the composition chooses which one carries meaning.
  const ICONS: Record<string, string> = { currency: "M12 3v18M16.5 7.5c-1-1.4-2.6-2-4.5-2-2.5 0-4.2 1.3-4.2 3.2 0 4.4 9 2.2 9 6.8 0 2-1.9 3.3-4.6 3.3-2.2 0-4-.8-5-2.4", people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c.4-3.6 3-5.6 6.5-5.6s6.1 2 6.5 5.6M16 4.3a3.5 3.5 0 0 1 0 6.5M18 14.8c2 .7 3.2 2.4 3.5 5.2", trend: "M3 17l6-6 4 4 8-8M15 7h6v6", alert: "M12 4 2.5 20h19L12 4ZM12 10v5M12 17.6v.4", box: "M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9ZM3.5 7.5 12 12l8.5-4.5M12 12v9", calendar: "M4 6h16v14H4V6ZM4 10h16M8 3v4M16 3v4", check: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 12.5l2.8 2.8L16.5 9.5", clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3.5 2", target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 12h.01", layers: "M12 3 3 8l9 5 9-5-9-5ZM3 12.5l9 5 9-5M3 16.5l9 4.5 9-4.5", chart: "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3", cart: "M3 4h2.5l2.4 11h10.2l2-8H7M9.5 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2ZM17 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z", document: "M6 3h8l4 4v14H6V3ZM14 3v4h4M9 12h6M9 16h6", pulse: "M3 12h4l2.5-6 4 12 2.5-6H21", star: "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8L12 3.5Z", tag: "M3.5 12V4h8l9 9-8 8-9-9ZM8 8.5h.01" };
  // Monotone cubic: the curve touches every real point and never rises above or dips below them.
  function smooth(p: number[][]) {
    const n = p.length; if (n < 3) return p.map((q, i) => `${i ? "L" : "M"}${q[0]},${q[1]}`).join(" ");
    const dx: number[] = [], sl: number[] = [], t: number[] = [];
    for (let i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0]; sl[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
    t[0] = sl[0]; t[n - 1] = sl[n - 2];
    for (let i = 1; i < n - 1; i++) t[i] = sl[i - 1] * sl[i] <= 0 ? 0 : 3 * (dx[i - 1] + dx[i]) / ((2 * dx[i] + dx[i - 1]) / sl[i - 1] + (dx[i] + 2 * dx[i - 1]) / sl[i]);
    let d = `M${p[0][0]},${p[0][1]}`;
    for (let i = 0; i < n - 1; i++) { const h = dx[i] / 3, r = (v: number) => Math.round(v * 100) / 100; d += ` C${r(p[i][0] + h)},${r(p[i][1] + t[i] * h)} ${r(p[i + 1][0] - h)},${r(p[i + 1][1] - t[i + 1] * h)} ${r(p[i + 1][0])},${r(p[i + 1][1])}`; }
    return d;
  }
  const shortDay = (iso: string) => iso.slice(5).split("-").reverse().join("/");
  let uid = 0;
  function graph(m: HTMLElement, b: any, result: any) {
    if (result.error) { m.appendChild(el("p", "Dados numéricos inválidos: gráfico não calculado.", { class: "nu-empty" })); return; }
    const svg = svgEl("svg", { viewBox: "0 0 640 230", role: "img", "aria-label": b.label, class: "nuf-chart" });
    svg.appendChild(svgEl("title", {}, b.label));
    const defs = svgEl("defs", {}); svg.appendChild(defs);
    const all = result.series.flatMap((s: any) => s.points.map((p: any) => p.value)), high = Math.max(1, ...all), low = Math.min(0, ...all), spread = high - low;
    const y = (n: number) => 190 - ((n - low) / spread) * 155;
    for (let i = 0; i <= 4; i++) {
      const n = low + (spread * i) / 4, yy = y(n);
      svg.appendChild(svgEl("line", { x1: "76", x2: "622", y1: String(yy), y2: String(yy), stroke: "var(--nu-line)", "stroke-dasharray": i ? "2 6" : "0" }));
      svg.appendChild(svgEl("text", { x: "68", y: String(yy + 4), "text-anchor": "end", fill: "var(--nu-muted)", "font-size": "11" }, fmt(n, b.format)));
    }
    const legend = el("div", "", { class: "nuf-legends" }), xs: number[] = [];
    result.series.forEach((s: any, si: number) => {
      if (!s.points.length) return;
      const points = s.points.map((p: any, i: number) => [s.points.length === 1 ? 350 : 76 + (i / (s.points.length - 1)) * 546, y(p.value)]);
      if (!si) points.forEach((p: number[]) => xs.push(p[0]));
      const d = smooth(points);
      if (b.kind === "area" && points.length > 1) {
        const id = "nuf-g" + (++uid), g = svgEl("linearGradient", { id, x1: "0", y1: "0", x2: "0", y2: "1" });
        g.appendChild(svgEl("stop", { offset: "0", "stop-color": color(si), "stop-opacity": ".34" })); g.appendChild(svgEl("stop", { offset: "1", "stop-color": color(si), "stop-opacity": "0" })); defs.appendChild(g);
        svg.appendChild(svgEl("path", { d: d + ` L${points[points.length - 1][0]},${y(low)} L${points[0][0]},${y(low)} Z`, fill: `url(#${id})` }));
      }
      if (points.length > 1) svg.appendChild(svgEl("path", { d, fill: "none", stroke: color(si), "stroke-width": "2.5", "stroke-linecap": "round", "stroke-linejoin": "round" }));
      points.forEach((p: number[], i: number) => { const c = svgEl("circle", { cx: String(p[0]), cy: String(p[1]), r: points.length > 40 ? "0" : "3.5", fill: "var(--nu-surface)", stroke: color(si), "stroke-width": "2" }); c.appendChild(svgEl("title", {}, `${s.points[i].label}: ${fmt(s.points[i].value, b.format)}`)); svg.appendChild(c); });
      const item = el("small", S.labels?.[s.label.replace(" · ", ".")] || s.label, { class: "nuf-legend" }); item.style.setProperty("--nuf-color", color(si)); legend.appendChild(item);
      const labels = s.points.length < 7 ? s.points : s.points.filter((_: any, i: number) => i % Math.ceil(s.points.length / 6) === 0);
      if (!si) labels.forEach((p: any) => { const i = s.points.indexOf(p); svg.appendChild(svgEl("text", { x: String(points[i][0]), y: "215", "text-anchor": "middle", fill: "var(--nu-muted)", "font-size": "11" }, shortDay(p.label))); });
    });
    m.appendChild(legend);
    const wrap = el("div", "", { class: "nuf-plot" }), tip = el("div", "", { class: "nuf-tip", role: "status" }); tip.hidden = true;
    const guide = svgEl("line", { y1: "30", y2: "190", stroke: "var(--nu-fg)", "stroke-opacity": ".25", visibility: "hidden" }); svg.appendChild(guide);
    wrap.append(svg, tip); m.appendChild(wrap);
    if (xs.length) {
      svg.addEventListener("pointermove", ev => {
        const box = svg.getBoundingClientRect(); if (!box.width) return;
        const px = ((ev as PointerEvent).clientX - box.left) / box.width * 640; let at = 0;
        xs.forEach((x, i) => { if (Math.abs(x - px) < Math.abs(xs[at] - px)) at = i; });
        guide.setAttribute("x1", String(xs[at])); guide.setAttribute("x2", String(xs[at])); guide.setAttribute("visibility", "visible");
        tip.replaceChildren(el("strong", shortDay(result.series[0].points[at].label)));
        result.series.forEach((s: any, si: number) => { if (!s.points[at]) return; const row = el("span", `${S.labels?.[s.label.replace(" · ", ".")] || s.label}: ${fmt(s.points[at].value, b.format)}`); row.style.setProperty("--nuf-color", color(si)); tip.appendChild(row); });
        tip.hidden = false; tip.style.left = Math.min(78, Math.max(2, xs[at] / 640 * 100 - 12)) + "%";
      });
      svg.addEventListener("pointerleave", () => { tip.hidden = true; guide.setAttribute("visibility", "hidden"); });
    }
    if (result.empty) m.appendChild(el("p", "Sem registros neste período. O gráfico aparecerá com seus dados.", { class: "nu-empty" }));
  }
  function refresh() {
    const data = read();
    for (const m of mounts) {
      const b: any = bindings.get(m.dataset.nuBind || ""); if (!b || ["search", "period", "export"].includes(b.kind)) continue;
      m.replaceChildren(); const r = compute(b, data, options, range);
      if (b.kind === "metric") {
        const dl = el("dl", "", { class: "nu-metrics nuf-metric" }), box = el("div"), dt = el("dt");
        if (b.icon && ICONS[b.icon]) { const ic = el("span", "", { class: "nuf-ico", "aria-hidden": "true" }), g = svgEl("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round" }); g.appendChild(svgEl("path", { d: ICONS[b.icon] })); ic.appendChild(g); dt.appendChild(ic); }
        dt.appendChild(el("span", b.label)); box.appendChild(dt); box.appendChild(el("dd", fmt(r.value, b.format), { "data-nu-value": b.id })); dl.appendChild(box); m.appendChild(dl);
        if (r.spark.length > 1) {
          const lo = Math.min(...r.spark), hi = Math.max(...r.spark), span = hi - lo || 1, step = 100 / (r.spark.length - 1);
          const pts = r.spark.map((v: number, i: number) => (i * step).toFixed(2) + "," + (hi === lo ? 14 : 25 - (v - lo) / span * 22).toFixed(2));
          const sp = svgEl("svg", { viewBox: "0 0 100 28", preserveAspectRatio: "none", class: "nuf-spark", "aria-hidden": "true", "data-nu-spark": b.id });
          sp.appendChild(svgEl("polygon", { points: "0,28 " + pts.join(" ") + " 100,28", fill: "var(--nu-primary)", opacity: ".14" }));
          sp.appendChild(svgEl("polyline", { points: pts.join(" "), fill: "none", stroke: "var(--nu-primary)", "stroke-width": "1.6", "stroke-linecap": "round", "stroke-linejoin": "round", "vector-effect": "non-scaling-stroke" })); m.appendChild(sp);
        }
        if (r.value !== null && r.previous !== null && r.previous !== 0) {
          const pct = (r.value - r.previous) / Math.abs(r.previous) * 100, dir = pct > 0.05 ? "up" : pct < -0.05 ? "down" : "flat";
          m.appendChild(el("small", `${dir === "up" ? "▲ +" : dir === "down" ? "▼ " : ""}${pct.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% vs período anterior`, { class: "nuf-delta", "data-dir": dir, "data-nu-delta": b.id }));
        } else {
          const note = r.error ? "Não calculado: valor inválido." : b.denominator && r.value === null ? "Sem base para calcular a taxa." : r.empty ? "Sem registros no período" : "";
          if (note) m.appendChild(el("small", note, { class: "nu-empty" }));
        }
        continue;
      }
      m.appendChild(el("h3", b.label));
      if (["line", "area"].includes(b.kind)) { graph(m, b, r); continue; }
      if (["bars", "donut", "funnel"].includes(b.kind)) {
        if (r.error || r.groups.some((g: any) => g.value < 0)) { m.appendChild(el("p", "Distribuição não calculada: valores inválidos.", { class: "nu-empty" })); continue; }
        const sum = r.groups.reduce((a: number, g: any) => a + g.value, 0), top = Math.max(1, ...r.groups.map((g: any) => g.value));
        const share = (v: number) => sum > 0 ? (v / sum * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%" : "";
        if (b.kind === "donut") {
          const svg = svgEl("svg", { viewBox: "0 0 240 200", role: "img", "aria-label": b.label, class: "nuf-donut" }); svg.appendChild(svgEl("title", {}, b.label));
          svg.appendChild(svgEl("circle", { cx: "120", cy: "100", r: "70", fill: "none", stroke: "var(--nu-line)", "stroke-width": "16" })); let offset = 0;
          const parts = r.groups.filter((g: any) => g.value > 0).length, gap = parts > 1 ? 1.2 : 0;
          r.groups.forEach((g: any, i: number) => { if (!sum || !g.value) return; const pct = (g.value / sum) * 100, len = Math.max(0.5, pct - gap); const circle = svgEl("circle", { cx: "120", cy: "100", r: "70", fill: "none", stroke: color(i), "stroke-width": "16", "stroke-linecap": parts > 1 ? "butt" : "round", pathLength: "100", "stroke-dasharray": `${len} ${100 - len}`, "stroke-dashoffset": String(-offset), transform: "rotate(-90 120 100)" }); circle.appendChild(svgEl("title", {}, g.label + ": " + fmt(g.value, b.format))); svg.appendChild(circle); offset += pct; });
          svg.appendChild(svgEl("text", { x: "120", y: "100", "text-anchor": "middle", fill: "var(--nu-fg)", "font-size": "22", "font-weight": "700" }, fmt(sum, b.format)));
          svg.appendChild(svgEl("text", { x: "120", y: "120", "text-anchor": "middle", fill: "var(--nu-muted)", "font-size": "11" }, "total")); m.appendChild(svg);
        }
        const groups = el("div", "", { class: b.kind === "funnel" ? "nuf-funnel" : "nuf-groups", "data-kind": b.kind });
        r.groups.forEach((g: any, i: number) => {
          const item = el("div", "", { class: "nuf-group" }); item.style.setProperty("--nuf-color", color(i)); item.style.setProperty("--nuf-w", Math.max(g.value ? 6 : 0, g.value / top * 100) + "%");
          item.appendChild(el("span", g.label)); item.appendChild(el("strong", fmt(g.value, b.format)));
          if (b.kind !== "donut") { const track = el("div", "", { class: "nuf-track", "aria-hidden": "true" }); track.appendChild(el("i")); item.appendChild(track); }
          const pct = share(g.value); if (pct) item.appendChild(el("small", pct + " do total")); groups.appendChild(item);
        }); m.appendChild(groups);
        if (r.empty) m.appendChild(el("p", "Nenhum registro neste período.", { class: "nu-empty" })); continue;
      }
      if (b.kind === "activity") {
        if (!r.activity.length) m.appendChild(el("p", "Nenhuma atividade recente. Seus registros aparecerão aqui.", { class: "nu-empty" }));
        const ul = el("ul", "", { class: "nuf-activity" });
        r.activity.forEach((a: any) => {
          const en = (M.project.entities || []).find((e: any) => e.slug === a.entity), row = (data[a.entity] || []).find((r: any) => r.id === a.id), title = row && en?.title ? String(row.v[en.title] ?? a.id) : a.id;
          const days = a.at > 0 ? Math.floor((Date.now() - a.at) / 86400000) : -1, when = a.at <= 0 ? "" : days === 0 ? "hoje" : days === 1 ? "ontem" : days > 1 && days <= 30 ? "há " + days + " dias" : new Date(a.at).toLocaleDateString("pt-BR", { timeZone: "UTC" });
          const li = el("li"), text = el("div"); li.appendChild(el("span", String(title).trim().split(/\s+/).slice(0, 2).map(w => w.charAt(0)).join("").toUpperCase() || "•", { class: "nuf-av", "aria-hidden": "true" }));
          text.appendChild(el("strong", title)); text.appendChild(el("small", (en?.label || a.entity) + (when ? " · " + when : ""))); li.appendChild(text);
          const stage = Object.keys(options).find(k => k.startsWith(a.entity + ".") && /status|etapa|fase|situac|andamento/.test(k)), val = stage && row ? row.v[stage.slice(a.entity.length + 1)] : null;
          if (typeof val === "string" && val && stage) { const pill = el("span", val, { class: "nu-pill" }); pill.style.setProperty("--nuf-color", color(Math.max(0, (options[stage] || []).indexOf(val)))); li.appendChild(pill); }
          ul.appendChild(li);
        }); m.appendChild(ul);
      }
    }
  }
  for (const m of mounts) {
    const b: any = bindings.get(m.dataset.nuBind || ""); if (!b) continue;
    if (b.kind === "search") { m.replaceChildren(); const input = el("input", "", { type: "search", "aria-label": b.label, placeholder: b.label }) as HTMLInputElement; input.oninput = () => { range.search = input.value.slice(0, 200); refresh(); }; m.appendChild(input); }
    if (b.kind === "period") {
      m.replaceChildren(); m.classList.add("nuf-period");
      const from = el("input", "", { type: "date", "aria-label": "Início do período" }) as HTMLInputElement, to = el("input", "", { type: "date", "aria-label": "Fim do período" }) as HTMLInputElement;
      const presets = el("div", "", { class: "nuf-presets", role: "group", "aria-label": b.label }), buttons: HTMLElement[] = [];
      const mark = (on: HTMLElement | null) => buttons.forEach(x => x.setAttribute("aria-pressed", String(x === on)));
      const change = () => { const invalid = !!(from.value && to.value && from.value > to.value); to.setCustomValidity(invalid ? "A data final deve ser posterior à inicial." : ""); if (invalid) { to.reportValidity(); return; } range.from = from.value; range.to = to.value; refresh(); };
      from.onchange = to.onchange = () => { mark(null); change(); };
      const iso = (d: Date) => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      const ago = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
      const set: Array<[string, () => [string, string]]> = [["Hoje", () => [ago(0), ago(0)]], ["7 dias", () => [ago(6), ago(0)]], ["30 dias", () => [ago(29), ago(0)]], ["Mês", () => { const d = new Date(); return [iso(new Date(d.getFullYear(), d.getMonth(), 1)), ago(0)]; }], ["Ano", () => { const d = new Date(); return [iso(new Date(d.getFullYear(), 0, 1)), ago(0)]; }], ["Tudo", () => ["", ""]]];
      set.forEach(([name, pick]) => { const bt = el("button", name, { type: "button", class: "nu-ghost", "aria-pressed": String(name === "Tudo") }); bt.onclick = () => { const [a, z] = pick(); from.value = a; to.value = z; mark(bt); change(); }; buttons.push(bt); presets.appendChild(bt); });
      const custom = el("div", "", { class: "nuf-dates" }); custom.append(from, to); m.append(presets, custom);
    }
    if (b.kind === "export") { m.replaceChildren(); const button = el("button", b.label, { type: "button" }); button.onclick = () => { const data = read(); const csv = ["Indicador;Valor", ...S.bindings.filter((x: any) => x.kind === "metric").map((x: any) => { const r = compute(x, data, options, range); const cell = (v: string) => `"${(/^[=+@-]/.test(v) ? "'" : "") + v.replace(/"/g, '""')}"`; return cell(x.label) + ";" + cell(fmt(r.value, x.format)); })].join("\r\n"); const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" })), a = el("a", "", { href: url, download: "indicadores.csv" }); a.click(); URL.revokeObjectURL(url); }; m.appendChild(button); }
  }
  document.addEventListener("nx-universal-change", event => { const detail = (event as CustomEvent).detail; if (detail?.key !== M.project.key) return; localSnapshot = detail.records; refresh(); });
  window.addEventListener("storage", e => { if (!e.key || e.key.startsWith(NS)) { localSnapshot = null; refresh(); } });
  if (canonical) {
    const observer = new MutationObserver(() => refresh());
    for (const host of document.querySelectorAll("[data-nx-list],[data-nx-sync],[data-nx-toast],[data-nx-who]")) observer.observe(host, { childList: true, subtree: true, attributes: false });
    window.addEventListener("hashchange", () => refresh());
  }
  refresh(); document.documentElement.setAttribute("data-nu-synthesis", "ready");
}.toString().replace("COMPUTE_PLACEHOLDER", computeSynthesis.toString())})();`;
// Placeholder is replaced with our own pure function at compile time, never with model text.
declare const COMPUTE_PLACEHOLDER: typeof computeSynthesis;
export const SYNTHESIS_CSS = `.nu-free{min-width:0}.nu-free *{min-width:0;box-sizing:border-box}.nu-free h1{font-size:clamp(1.4rem,3vw,2rem);line-height:1.2}.nu-free h3{font-size:.95rem;font-weight:600;margin:0 0 16px}.nu-free p{color:var(--nu-muted)}.nu-free [data-nu-bind]{min-width:0}
.nuf-plot{position:relative}.nuf-chart{display:block;width:100%;height:auto;min-height:150px;touch-action:pan-y}.nuf-legends{display:flex;flex-wrap:wrap;gap:6px 16px;margin-bottom:8px}.nuf-legend{display:inline-flex;align-items:center;gap:6px;color:var(--nu-muted)}.nuf-legend::before,.nuf-tip span::before{content:"";width:8px;height:8px;border-radius:99px;background:var(--nuf-color);flex:none}
.nuf-tip{position:absolute;top:4px;z-index:2;display:grid;gap:2px;padding:8px 10px;border:1px solid var(--nu-line);border-radius:calc(var(--nu-radius)*.6);background:var(--nu-surface);box-shadow:var(--nu-shadow);font-size:.75rem;pointer-events:none;white-space:nowrap}.nuf-tip[hidden]{display:none}.nuf-tip span{display:flex;align-items:center;gap:6px}
.nuf-donut{display:block;width:min(100%,230px);margin:0 auto 12px}
.nuf-metric{display:block}.nuf-metric dt{display:flex;align-items:center;gap:10px;font-size:.8rem;letter-spacing:.01em}.nuf-ico{display:grid;place-items:center;flex:none;width:34px;height:34px;border-radius:calc(var(--nu-radius)*.7);background:color-mix(in oklab,var(--nu-primary) 16%,transparent);color:var(--nu-primary)}.nuf-metric dd{margin-top:10px;font-size:clamp(1.15rem,1.9vw,1.85rem);font-weight:700;white-space:nowrap;letter-spacing:-.025em;font-variant-numeric:tabular-nums}.nuf-metric+.nu-empty{display:block;margin-top:6px;font-size:.75rem}
.nuf-delta{display:inline-block;margin-top:8px;padding:2px 9px;border-radius:99px;font-size:.72rem;font-weight:600;background:var(--nu-soft);color:var(--nu-fg)}.nuf-delta[data-dir=up]{background:color-mix(in oklab,var(--nu-primary) 18%,transparent)}
.nuf-groups{display:grid;gap:12px}.nuf-group{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:baseline;font-size:.88rem}.nuf-group>span{display:flex;align-items:center;gap:8px}.nuf-groups[data-kind=donut] .nuf-group>span::before{content:"";width:9px;height:9px;border-radius:3px;background:var(--nuf-color);flex:none}.nuf-group strong{font-variant-numeric:tabular-nums}.nuf-group small{grid-column:1/-1;color:var(--nu-muted);font-size:.72rem}
.nuf-track{grid-column:1/-1;height:8px;border-radius:99px;background:var(--nu-soft);overflow:hidden}.nuf-track i{display:block;height:100%;width:var(--nuf-w);border-radius:99px;background:linear-gradient(90deg,var(--nuf-color),color-mix(in oklab,var(--nuf-color) 60%,transparent))}
.nuf-funnel{display:grid;gap:10px}.nuf-funnel .nuf-track{height:30px;border-radius:calc(var(--nu-radius)*.6);background:transparent;display:flex;justify-content:center}.nuf-funnel .nuf-track i{border-radius:calc(var(--nu-radius)*.6);min-width:4px}
.nuf-spark{display:block;width:100%;height:30px;margin-top:10px;overflow:visible}
.nuf-activity{list-style:none;margin:0;padding:0}.nuf-activity li{position:relative;display:grid;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:12px;padding:10px 0}.nuf-activity li:not(:last-child)::after{content:"";position:absolute;left:16.5px;top:46px;bottom:-8px;width:1px;background:var(--nu-line)}.nuf-av{display:grid;place-items:center;width:34px;height:34px;border-radius:99px;background:color-mix(in oklab,var(--nu-primary) 16%,transparent);color:var(--nu-primary);font-size:.72rem;font-weight:700;letter-spacing:.02em}.nuf-activity strong,.nuf-activity small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.nuf-activity strong{font-size:.9rem}.nuf-activity small{color:var(--nu-muted);font-size:.75rem}.nuf-activity .nu-pill{display:inline-flex;align-items:center;gap:6px;flex:none;font-size:.72rem;white-space:nowrap}.nuf-activity .nu-pill::before{content:"";width:6px;height:6px;border-radius:99px;background:var(--nuf-color)}
.nx-free-host .nx-scroll{border:1px solid var(--nu-line);border-radius:var(--nu-radius);background:var(--nu-surface)}.nx-free-host .nx-table th{font-size:.7rem;letter-spacing:.04em;padding-block:12px}.nx-free-host .nx-table td{padding-block:14px}.nx-free-host .nx-table tbody tr:first-child td{border-top:0}.nx-free-host .nx-table td:first-child{font-weight:600;color:var(--nu-fg)}.nx-free-host .nx-table tbody tr{transition:background .15s}
.nu-free [data-nu-bind] input{max-width:100%}.nuf-period{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.nuf-presets{display:inline-flex;flex-wrap:wrap;gap:2px;padding:3px;border:1px solid var(--nu-line);border-radius:var(--nu-radius);background:var(--nu-surface)}.nx-universal .nuf-presets button{min-height:36px;margin:0;padding:6px 12px;border:0;font-size:.82rem;border-radius:calc(var(--nu-radius)*.7)}.nx-universal .nuf-presets button[aria-pressed=true]{background:var(--nu-primary);color:var(--nu-on-primary)}.nuf-dates{display:flex;flex-wrap:wrap;gap:8px}.nu-free [data-nu-bind] input[type=date]{width:auto;min-height:44px}.nu-free .nu-empty{font-size:.8rem;color:var(--nu-muted)}
@media(max-width:700px){.nuf-chart{min-height:130px}.nuf-presets{width:100%}.nx-universal .nuf-presets button{flex:1 1 auto;min-height:44px}.nuf-dates,.nuf-dates input{flex:1 1 130px}}`;
