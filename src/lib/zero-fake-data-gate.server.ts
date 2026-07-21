/**
 * NEXORA — Zero Fake Data Gate.
 *
 * Auditoria bloqueante que impede a entrega de SaaS contendo dados
 * comerciais fictícios. Roda entre o Enterprise Quality Engine e o
 * Master Architecture Audit; se detectar registros sintéticos, força
 * status FAILED com a mensagem oficial:
 *   "SaaS contains synthetic business data."
 *
 * Verifica:
 *   - spec.seed[].records (seeds injetados no pipeline)
 *   - spec.records (dados iniciais materializados no manifest)
 *   - fallbacks/mock em spec.demoMode / spec.mockData / spec.fixtures
 *   - marcadores clássicos: exemplo.com/example.com, "lorem ipsum",
 *     nomes gerados (John Doe / Jane Doe / Fulano), preços redondos
 *     repetidos, ids "seed-*"/"demo-*".
 */

export type FakeDataViolation = {
  path: string;
  reason: string;
  sample?: string;
};

export type ZeroFakeDataReport = {
  status: "PASS" | "FAILED";
  message: string;
  violations: FakeDataViolation[];
  scanned: { seeds: number; records: number; fixtures: number };
};

const FAKE_EMAIL_RE = /@(exemplo|example|test|teste|fake|mock|demo|lorem)\.(com|com\.br|org|net|io|dev)\b/i;
const FAKE_NAME_RE = /\b(john\s+doe|jane\s+doe|fulano|beltrano|sicrano|lorem\s+ipsum|test\s+user|usuário\s+teste)\b/i;
const FAKE_ID_RE = /^(seed|demo|mock|fake|sample|dummy|placeholder)[-_]/i;
const FAKE_TOKEN_RE = /\blorem\s+ipsum\b|\bdolor\s+sit\s+amet\b|\bplaceholder\b/i;

function isPlainRecord(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function inspectValue(val: unknown, path: string, out: FakeDataViolation[]) {
  if (val == null) return;
  if (typeof val === "string") {
    if (FAKE_EMAIL_RE.test(val)) out.push({ path, reason: "email de domínio fictício", sample: val });
    else if (FAKE_NAME_RE.test(val)) out.push({ path, reason: "nome gerado automaticamente", sample: val });
    else if (FAKE_ID_RE.test(val)) out.push({ path, reason: "id de seed/demo/mock", sample: val });
    else if (FAKE_TOKEN_RE.test(val)) out.push({ path, reason: "texto placeholder", sample: val });
    return;
  }
  if (Array.isArray(val)) {
    val.forEach((v, i) => inspectValue(v, `${path}[${i}]`, out));
    return;
  }
  if (isPlainRecord(val)) {
    for (const k of Object.keys(val)) inspectValue(val[k], `${path}.${k}`, out);
  }
}

function inspectPrices(records: Array<Record<string, unknown>>, path: string, out: FakeDataViolation[]) {
  // Preços artificiais: múltiplos registros com valores idênticos "redondos"
  // (99, 99.90, 199, 199.90, 299, 999). Sinal clássico de tabela sintética.
  const roundish = new Set([9.9, 19.9, 29.9, 49, 49.9, 59.9, 79.9, 89.9, 99, 99.9, 129, 149, 179, 199, 199.9, 249, 299, 399, 499, 599, 699, 799, 899, 999]);
  const priceKeys = ["price", "preco", "preço", "valor", "amount", "price_cents"];
  const values: number[] = [];
  for (const r of records) {
    for (const k of priceKeys) {
      const v = r?.[k];
      const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
      if (Number.isFinite(n)) values.push(n);
    }
  }
  if (values.length < 3) return;
  const roundCount = values.filter((v) => roundish.has(v)).length;
  if (roundCount / values.length >= 0.6) {
    out.push({ path, reason: "preços artificiais repetidos (padrão de seed)", sample: values.slice(0, 5).join(", ") });
  }
}

/**
 * Verifica se o spec contém dados comerciais fictícios.
 * Bloqueante: dispara antes de DELIVERY_READY.
 */
export function assertNoSyntheticRecords(spec: unknown): ZeroFakeDataReport {
  const out: FakeDataViolation[] = [];
  const s = (spec ?? {}) as Record<string, unknown>;

  // demoMode explícito é violação — só é aceito em ambiente demo isolado.
  if (s.demoMode === true) {
    out.push({ path: "spec.demoMode", reason: "demoMode ativo — SaaS de produção deve iniciar com banco limpo" });
  }
  if (s.mockData || s.fixtures) {
    out.push({ path: s.mockData ? "spec.mockData" : "spec.fixtures", reason: "mock/fixture presente no manifest" });
  }

  const seed = Array.isArray(s.seed) ? (s.seed as Array<{ entity?: string; records?: unknown[] }>) : [];
  let seedCount = 0;
  for (const block of seed) {
    const recs = Array.isArray(block?.records) ? block!.records! : [];
    seedCount += recs.length;
    const entity = String(block?.entity ?? "seed");
    if (recs.length === 0) continue;
    inspectValue(recs, `spec.seed[${entity}]`, out);
    inspectPrices(recs.filter(isPlainRecord) as Array<Record<string, unknown>>, `spec.seed[${entity}]`, out);
  }

  const records = Array.isArray(s.records) ? (s.records as unknown[]) : [];
  if (records.length) {
    inspectValue(records, "spec.records", out);
    inspectPrices(records.filter(isPlainRecord) as Array<Record<string, unknown>>, "spec.records", out);
  }

  // Fallbacks/mock declarados em outros manifestos comuns.
  const frontend = (s.frontend ?? {}) as Record<string, unknown>;
  if (isPlainRecord(frontend) && (frontend.mockData || frontend.demoRecords)) {
    out.push({ path: "spec.frontend.mockData", reason: "frontend manifest com mock/demo embutido" });
  }

  const status: "PASS" | "FAILED" = out.length === 0 ? "PASS" : "FAILED";
  return {
    status,
    message: status === "PASS" ? "No synthetic business data detected." : "SaaS contains synthetic business data.",
    violations: out,
    scanned: { seeds: seedCount, records: records.length, fixtures: (s.mockData ? 1 : 0) + (s.fixtures ? 1 : 0) },
  };
}

export const ZeroFakeDataGate = { assertNoSyntheticRecords };
