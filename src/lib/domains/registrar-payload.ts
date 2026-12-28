/**
 * NEXORA — montagem PURA dos dados enviados ao registrador e à borda.
 * Sem I/O: testável isoladamente.
 */

export type Registrant = {
  type: "pf" | "pj";
  name: string;
  document: string;
  company?: string;
  email: string;
  phone: string;
  country?: string;
  state?: string;
  city?: string;
  address?: string;
  zip?: string;
};

export function splitDomain(domain: string): { name: string; extension: string } {
  const d = domain.trim().toLowerCase().replace(/\.$/, "");
  const i = d.indexOf(".");
  if (i <= 0) throw new Error("INVALID_DOMAIN");
  return { name: d.slice(0, i), extension: d.slice(i + 1) };
}

/** Telefone no formato exigido pelo registrador (+55.11.999999999). */
export function splitPhone(raw: string, defaultCountry = "55") {
  const digits = String(raw ?? "").replace(/\D/g, "");
  let rest = digits;
  let country = defaultCountry;
  if (rest.startsWith(defaultCountry) && rest.length >= 12) rest = rest.slice(defaultCountry.length);
  else if (rest.length > 11) {
    country = rest.slice(0, rest.length - 11);
    rest = rest.slice(-11);
  }
  return { country_code: `+${country}`, area_code: rest.slice(0, 2), subscriber_number: rest.slice(2) };
}

export function splitName(full: string) {
  const parts = full.trim().split(/\s+/);
  const first = parts.shift() ?? full;
  return { first_name: first, last_name: parts.join(" ") || first };
}

/** Separa "Rua X, 123" em rua e número. */
export function splitStreet(address?: string) {
  const a = String(address ?? "").trim();
  const m = a.match(/^(.*?)[,\s]+(\d+[a-zA-Z]?)\b(.*)$/);
  if (!m) return { street: a || "N/A", number: "S/N" };
  return { street: m[1]!.trim(), number: m[2]!.trim() };
}

export function buildCustomerPayload(r: Registrant) {
  const doc = r.document.replace(/\D/g, "");
  const { street, number } = splitStreet(r.address);
  return {
    name: splitName(r.name),
    company_name: r.type === "pj" ? r.company || r.name : undefined,
    email: r.email.trim().toLowerCase(),
    phone: splitPhone(r.phone),
    address: {
      street,
      number,
      zipcode: String(r.zip ?? "").replace(/\D/g, "") || "00000000",
      city: r.city || "N/A",
      state: r.state || "",
      country: (r.country || "BR").slice(0, 2).toUpperCase(),
    },
    additional_data: r.type === "pj" ? { company_registration_number: doc } : { social_security_number: doc },
  };
}

export type EdgeDnsRecord = { type: "A" | "CNAME" | "TXT"; name: string; value: string };

/**
 * Registros que fazem o domínio chegar à borda da Nexora:
 *  - `www` sempre via CNAME para o alvo da borda;
 *  - raiz via A para os IPs da borda (ou o IP padrão quando não há borda);
 *  - TXT de verificação de propriedade.
 */
export function edgeRecords(args: { token: string; cnameTarget?: string | null; apexIps: string[]; fallbackIp: string }): EdgeDnsRecord[] {
  const out: EdgeDnsRecord[] = [];
  const ips = args.apexIps.length ? args.apexIps : [args.fallbackIp];
  for (const ip of ips) out.push({ type: "A", name: "@", value: ip });
  if (args.cnameTarget) out.push({ type: "CNAME", name: "www", value: args.cnameTarget });
  else for (const ip of ips) out.push({ type: "A", name: "www", value: ip });
  if (args.token) out.push({ type: "TXT", name: "_nexora", value: `nexora-verify=${args.token}` });
  return out;
}

/** Estado da borda → estado do domínio na Nexora. */
export function edgeStateToStatus(hostnameStatus?: string, sslStatus?: string): { status: "active" | "verifying" | "failed"; ssl: "issued" | "pending" | "failed" } {
  const h = String(hostnameStatus ?? "").toLowerCase();
  const s = String(sslStatus ?? "").toLowerCase();
  if (h === "active" && s === "active") return { status: "active", ssl: "issued" };
  if (["blocked", "moved", "deleted"].includes(h) || ["validation_timed_out", "issuance_timed_out", "expired", "deleted"].includes(s))
    return { status: "failed", ssl: "failed" };
  return { status: "verifying", ssl: "pending" };
}

/** Status de domínio do registrador → estado do pedido. */
export function registrarStatusToState(status?: string): "ACTIVE" | "REGISTERING" | "FAILED" {
  const s = String(status ?? "").toUpperCase();
  if (s === "ACT") return "ACTIVE";
  if (["FAI", "DEL"].includes(s)) return "FAILED";
  return "REGISTERING";
}
