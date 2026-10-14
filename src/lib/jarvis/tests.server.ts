// Testes reais e não destrutivos de cada integração. Nunca registra segredos.
import { statusFromHttp } from "./catalog";

export type TestOut = { status: string; result: string };
const T = (ms = 12000) => AbortSignal.timeout(ms);
const fail = (r: Response, what: string): TestOut => ({ status: statusFromHttp(r.status), result: `${what}: HTTP ${r.status}` });

export async function runTest(id: string, cfg: Record<string, string>, sec: Record<string, string>, ctx: { supabase: any }): Promise<TestOut> {
  const oai = process.env.OPENAI_API_KEY;
  const envK: Record<string, string> = { brave: "BRAVE_API_KEY", openweather: "OPENWEATHER_API_KEY", google_routes: "GOOGLE_ROUTES_API_KEY" };
  if (envK[id] && !sec.api_key && process.env[envK[id]]) sec = { ...sec, api_key: process.env[envK[id]]! };
  switch (id) {
    case "openai": {
      if (!oai) return { status: "not_configured", result: "Chave OpenAI não configurada no servidor" };
      const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", signal: T(), headers: { Authorization: `Bearer ${oai}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: cfg.model || "gpt-4o-mini", max_tokens: 5, messages: [{ role: "user", content: "Responda só: ok" }] }) });
      return r.ok ? { status: "connected", result: "Resposta gerada com sucesso" } : fail(r, "OpenAI");
    }
    case "openai_tts":
    case "openai_stt": {
      if (!oai) return { status: "not_configured", result: "Chave OpenAI não configurada no servidor" };
      const tts = await fetch("https://api.openai.com/v1/audio/speech", { method: "POST", signal: T(20000), headers: { Authorization: `Bearer ${oai}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: (id === "openai_tts" && cfg.model) || "tts-1", voice: cfg.voice || "alloy", input: "Teste do Jarvis" }) });
      if (!tts.ok) return fail(tts, "TTS");
      const audio = await tts.arrayBuffer();
      if (id === "openai_tts") return { status: "connected", result: `Áudio gerado (${Math.round(audio.byteLength / 1024)} KB)` };
      const fd = new FormData();
      fd.append("file", new Blob([audio], { type: "audio/mpeg" }), "teste.mp3");
      fd.append("model", cfg.model || "whisper-1");
      const r = await fetch("https://api.openai.com/v1/audio/transcriptions", { method: "POST", signal: T(20000), headers: { Authorization: `Bearer ${oai}` }, body: fd });
      if (!r.ok) return fail(r, "STT");
      const j: any = await r.json();
      return { status: "connected", result: `Transcrito: "${String(j.text ?? "").slice(0, 60)}"` };
    }
    case "backend": {
      const { error } = await ctx.supabase.from("profiles").select("id", { head: true, count: "exact" }).limit(1);
      return error ? { status: "unavailable", result: "Falha na leitura autorizada" } : { status: "connected", result: "Leitura autorizada OK" };
    }
    case "nexora_api": {
      const { count, error } = await ctx.supabase.from("ai_builder_projects").select("id", { head: true, count: "exact" });
      return error ? { status: "unavailable", result: "Falha na consulta" } : { status: "connected", result: `${count ?? 0} projeto(s) acessíveis` };
    }
    case "brave": {
      if (!sec.api_key) return { status: "not_configured", result: "Informe a API Key" };
      const r = await fetch("https://api.search.brave.com/res/v1/web/search?q=nexora&count=1", { signal: T(), headers: { "X-Subscription-Token": sec.api_key, Accept: "application/json" } });
      return r.ok ? { status: "connected", result: "Pesquisa executada" } : fail(r, "Brave");
    }
    case "openweather": {
      if (!sec.api_key) return { status: "not_configured", result: "Informe a API Key" };
      const q = encodeURIComponent(cfg.city || "São Paulo,BR");
      const r = await fetch(`https://api.openweathermap.org/data/2.5/weather?q=${q}&units=${cfg.units || "metric"}&lang=pt_br&appid=${sec.api_key}`, { signal: T() });
      if (!r.ok) return fail(r, "OpenWeather");
      const j: any = await r.json();
      return { status: "connected", result: `${j.name}: ${Math.round(j.main?.temp)}°, ${j.weather?.[0]?.description ?? ""}` };
    }
    case "google_routes": {
      if (!sec.api_key) return { status: "not_configured", result: "Informe a API Key" };
      const r = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", { method: "POST", signal: T(), headers: { "X-Goog-Api-Key": sec.api_key, "X-Goog-FieldMask": "routes.duration,routes.distanceMeters", "Content-Type": "application/json" }, body: JSON.stringify({ origin: { address: "Avenida Paulista, São Paulo" }, destination: { address: "Parque Ibirapuera, São Paulo" }, travelMode: "DRIVE" }) });
      if (!r.ok) return fail(r, "Routes");
      const j: any = await r.json();
      const rt = j.routes?.[0];
      return rt ? { status: "connected", result: `Rota: ${(rt.distanceMeters / 1000).toFixed(1)} km, ${rt.duration}` } : { status: "unavailable", result: "Sem rota retornada" };
    }
    case "slack": {
      if (!sec.bot_token) return { status: "not_configured", result: "Informe o Bot Token" };
      if (!sec.bot_token.startsWith("xoxb-")) return { status: "auth_error", result: "Use um token de bot (xoxb-), não de usuário" };
      const r = await fetch("https://slack.com/api/auth.test", { method: "POST", signal: T(), headers: { Authorization: `Bearer ${sec.bot_token}` } });
      const j: any = await r.json().catch(() => ({}));
      return j.ok ? { status: "connected", result: `Workspace: ${j.team}` } : { status: j.error === "missing_scope" ? "permission_denied" : "auth_error", result: `Slack: ${j.error ?? r.status}` };
    }
    case "google_calendar": case "gmail": case "google_drive": case "google_docs": {
      if (!cfg.client_id || !sec.client_secret) return { status: "not_configured", result: "Informe Client ID e Client Secret" };
      // Troca de código inválido: Google responde invalid_grant se o cliente é válido, invalid_client se não.
      const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", signal: T(), headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: cfg.client_id, client_secret: sec.client_secret, grant_type: "authorization_code", code: "nexora-probe", redirect_uri: "https://mynexora.org/oauth/jarvis/return" }) });
      const j: any = await r.json().catch(() => ({}));
      if (j.error === "invalid_client" || j.error === "unauthorized_client") return { status: "auth_error", result: "Cliente OAuth inválido" };
      return { status: "pending_auth", result: "Cliente OAuth válido — falta autorizar a conta" };
    }
    case "ms_graph": {
      if (!cfg.client_id || !sec.client_secret) return { status: "not_configured", result: "Informe Client ID e Client Secret" };
      const tenant = encodeURIComponent(cfg.tenant_id || "common");
      if (tenant === "common") return { status: "pending_auth", result: "Configurado — falta autorizar a conta Microsoft" };
      const r = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, { method: "POST", signal: T(), headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ client_id: cfg.client_id, client_secret: sec.client_secret, grant_type: "client_credentials", scope: "https://graph.microsoft.com/.default" }) });
      return r.ok ? { status: "pending_auth", result: "App válido — falta autorizar a conta" } : fail(r, "Microsoft");
    }
    case "fcm": {
      if (!sec.service_account) return { status: "not_configured", result: "Informe a conta de serviço" };
      try {
        const sa = JSON.parse(sec.service_account);
        if (!sa.client_email || !sa.private_key) return { status: "auth_error", result: "JSON sem client_email/private_key" };
        return { status: "configured", result: "Credencial válida em formato; envio real ainda não testado" };
      } catch { return { status: "auth_error", result: "JSON inválido" }; }
    }
    default:
      return { status: "not_configured", result: "Integração futura — nenhum agente local ativo" };
  }
}
