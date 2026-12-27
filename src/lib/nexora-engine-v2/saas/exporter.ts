/** Exportador: separa o HTML gerado em index.html + styles.css + app.js + README.md e empacota em ZIP (STORE, sem dependência). */
import { compileSoftwarePackage } from "../universal/software";
import { semanticSchema } from "./semantic-contract";
import type { Requirements } from "../structure";

export type ExportFiles = Record<string, string>;

const REQUIRED_SOFTWARE_FILES = ["manifest.json", "rules/check.js", "rules/bindings.json"] as const;
/** Stored package is accepted only when its paths, manifest and every byte match a fresh contract compilation. */
export function isSoftwarePackageIntact(candidate: unknown, compiled: ExportFiles): candidate is ExportFiles {
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return false;
  const files = candidate as Record<string, unknown>;
  const entries = Object.entries(files);
  if (entries.length !== Object.keys(compiled).length || REQUIRED_SOFTWARE_FILES.some((path) => typeof files[path] !== "string")) return false;
  if (entries.some(([path, source]) => typeof source !== "string" || path.length > 180 || path.startsWith("/") || path.split("/").includes("..") || !(path in compiled))) return false;
  try {
    const manifest = JSON.parse(String(files["manifest.json"])) as { version?: unknown; execution?: unknown };
    if (manifest.version !== "nexora.software.v1" || manifest.execution !== "isolated_react") return false;
  } catch { return false; }
  return Object.entries(compiled).every(([path, source]) => files[path] === source);
}

export function splitProject(html: string, name: string): ExportFiles {
  const css: string[] = [];
  const js: string[] = [];
  let h = html.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/gi, (_, c: string) => { css.push(c.trim()); return ""; });
  h = h.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (m, attrs: string, c: string) => {
    if (/\bsrc=/i.test(attrs) || /type=["']?application\/(ld\+)?json/i.test(attrs)) return m; // externos e dados ficam
    js.push(c.trim()); return "";
  });
  h = /<\/head>/i.test(h) ? h.replace(/<\/head>/i, '<link rel="stylesheet" href="styles.css">\n</head>') : '<link rel="stylesheet" href="styles.css">\n' + h;
  h = /<\/body>/i.test(h) ? h.replace(/<\/body>/i, '<script src="app.js"></script>\n</body>') : h + '\n<script src="app.js"></script>';
  const modules: ExportFiles = {};
  const data = html.match(/<script type="application\/json" id="nx-data">([\s\S]*?)<\/script>/)?.[1];
  if (data) {
    try {
      const d = JSON.parse(data) as {
        brand?: string; semantic?: unknown; ent?: Requirements["entities"]; routes?: Requirements["routes"];
        dash?: Requirements["dash"]; tables?: Record<string, string> | null;
        software?: Record<string, string>;
        softwarePackage?: { version?: string; files?: Record<string, string> };
        softwareManifest?: unknown;
      };
      const parsed = semanticSchema.safeParse(d.semantic);
      // Recompile from the validated contract and reuse stored source only when every byte matches it.
      if (parsed.success && d.ent && d.routes) {
        const prompt = [
          ...(parsed.data.business?.requirements.map(r => r.evidence) ?? []),
          ...parsed.data.screens.flatMap(screen => screen.blocks.map(block => block.evidence ?? "")),
        ].filter(Boolean).join("\n");
        const plan = { requirements: { entities: d.ent, routes: d.routes, dash: d.dash ?? [], ...(d.tables ? { tables: d.tables } : {}) }, semantic: parsed.data };
        const compiled = compileSoftwarePackage(plan, prompt, String(d.brand ?? name));
        const hasLegacy = d.software !== undefined;
        const hasPackage = d.softwarePackage !== undefined;
        const packageFiles = d.softwarePackage?.files;
        const packageVersionOk = !hasPackage || d.softwarePackage?.version === "nexora.software.v1";
        const legacyOk = !hasLegacy || isSoftwarePackageIntact(d.software, compiled);
        const packageOk = !hasPackage || (packageVersionOk && isSoftwarePackageIntact(packageFiles, compiled));
        const manifestOk = d.softwareManifest === undefined || JSON.stringify(d.softwareManifest) === JSON.stringify(JSON.parse(compiled["manifest.json"]!));
        const sourcesAgree = !hasLegacy || !hasPackage || JSON.stringify(d.software) === JSON.stringify(packageFiles);
        const saved = (hasLegacy || hasPackage) && legacyOk && packageOk && manifestOk && sourcesAgree
          ? (hasPackage ? packageFiles : d.software) : null;
        const filesToExport = saved ?? compiled;
        for (const [path, source] of Object.entries(filesToExport)) modules["software/" + path] = source;
      }
    } catch { modules["software/NOT_GENERATED.txt"] = "O contrato salvo não passou na validação modular. A exportação do aplicativo original foi preservada."; }
  }
  return {
    ...modules,
    "index.html": h,
    "styles.css": css.join("\n\n"),
    "app.js": js.join(";\n\n"),
    "README.md": `# ${name}\n\nExportado da Nexora.\n\n- \`index.html\`: estrutura\n- \`styles.css\`: visual\n- \`app.js\`: comportamento\n\nAbra \`index.html\` num servidor estático (ex.: \`npx serve .\`).\n`,
  };
}

const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(b: Uint8Array): number { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff]! ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

export function zipFiles(files: ExportFiles): Uint8Array {
  const enc = new TextEncoder(); const parts: Uint8Array[] = []; const cent: Uint8Array[] = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
    const lh = new Uint8Array(30 + nb.length); const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true);
    lv.setUint32(14, crc, true); lv.setUint32(18, data.length, true); lv.setUint32(22, data.length, true); lv.setUint16(26, nb.length, true); lh.set(nb, 30);
    const ch = new Uint8Array(46 + nb.length); const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true); cv.setUint16(28, nb.length, true); cv.setUint32(42, off, true); ch.set(nb, 46);
    parts.push(lh, data); cent.push(ch); off += lh.length + data.length;
  }
  const csize = cent.reduce((s, c) => s + c.length, 0); const n = cent.length;
  const end = new Uint8Array(22); const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, n, true); ev.setUint16(10, n, true); ev.setUint32(12, csize, true); ev.setUint32(16, off, true);
  const all = [...parts, ...cent, end]; const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0)); let p = 0; for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}
