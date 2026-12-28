/** Taxa CDI de referência — série oficial SGS 12 do Banco Central. Nunca inventa taxa. */
type Db = { from: (t: string) => any };

export async function refreshCdi(): Promise<number> {
  const res = await fetch("https://api.bcb.gov.br/dados/serie/bcdata.sgs.12/dados/ultimos/60?formato=json", {
    headers: { accept: "application/json" },
  });
  if (!res.ok) throw new Error(`BCB ${res.status}`);
  const rows = (await res.json()) as { data: string; valor: string }[];
  const payload = rows
    .map((r) => {
      const [d, m, y] = r.data.split("/");
      const daily = Number(String(r.valor).replace(",", "."));
      return {
        rate_code: "CDI",
        reference_date: `${y}-${m}-${d}`,
        daily_rate: daily,
        annual_rate: Math.round((Math.pow(1 + daily / 100, 252) - 1) * 10000) / 100,
        source: "Banco Central do Brasil — SGS 12",
        fetched_at: new Date().toISOString(),
      };
    })
    .filter((r) => Number.isFinite(r.daily_rate) && r.daily_rate > 0);
  if (!payload.length) return 0;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin
    .from("financial_rate_history")
    .upsert(payload, { onConflict: "rate_code,reference_date" });
  if (error) throw error;
  return payload.length;
}

export async function loadCdi(db: Db, sinceDate: string) {
  const load = async () => {
    const { data } = await db
      .from("financial_rate_history")
      .select("reference_date, daily_rate, annual_rate, source, fetched_at")
      .eq("rate_code", "CDI")
      .gte("reference_date", sinceDate)
      .order("reference_date");
    return (data ?? []) as { reference_date: string; daily_rate: number; annual_rate: number; source: string; fetched_at: string }[];
  };
  let rows = await load();
  const latest = rows[rows.length - 1];
  const stale = !latest || Date.now() - new Date(latest.fetched_at).getTime() > 12 * 3600_000;
  if (stale) {
    try {
      await refreshCdi();
      rows = await load();
    } catch (e) {
      console.error("[finance] CDI refresh failed", e);
    }
  }
  // Se o período pedido não tiver pontos, usa o ponto mais recente disponível.
  if (!rows.length) {
    const { data } = await db
      .from("financial_rate_history")
      .select("reference_date, daily_rate, annual_rate, source, fetched_at")
      .eq("rate_code", "CDI")
      .order("reference_date", { ascending: false })
      .limit(1);
    rows = data ?? [];
  }
  return rows.map((r) => ({ ...r, daily_rate: Number(r.daily_rate), annual_rate: Number(r.annual_rate) }));
}
