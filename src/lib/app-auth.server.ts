// Server-only: contas dos usuários finais dos apps gerados. Importar só dentro de handlers.
import {
  APP_LOCK_MINUTES,
  APP_MAX_ACCOUNTS_PER_IP,
  APP_MAX_FAILED_LOGINS,
  avatarMime,
  hashPassword,
  signToken,
  verifyPassword,
  verifyToken,
} from "@/lib/app-auth";
import { CALLBACK_URL, clientCreds } from "@/lib/ads-oauth.server";
import { nexoraSubdomainUrl, normalizeHostname } from "@/lib/public-site-routing";

const SESSION_TTL = 60 * 60 * 24 * 30;
const secret = () => {
  const s = process.env.APP_AUTH_SECRET;
  if (!s) throw new Error("APP_AUTH_SECRET ausente");
  return s;
};
const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin;

export class AppAuthError extends Error {
  constructor(public status: number, msg: string) {
    super(msg);
  }
}

async function ipHash(projectId: string, ip: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${projectId}:${ip}`));
  return Array.from(new Uint8Array(d), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function assertProject(projectId: string) {
  const { data } = await (await admin())
    .from("ai_builder_projects")
    .select("id,deleted_at")
    .eq("id", projectId)
    .maybeSingle();
  if (!data || data.deleted_at) throw new AppAuthError(404, "App não encontrado");
}

async function assertIpQuota(projectId: string, ip: string) {
  const h = await ipHash(projectId, ip);
  const { count } = await (await admin())
    .from("app_end_users")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId)
    .eq("ip_hash", h);
  if ((count ?? 0) >= APP_MAX_ACCOUNTS_PER_IP)
    throw new AppAuthError(429, `Limite de ${APP_MAX_ACCOUNTS_PER_IP} contas por rede neste app.`);
  return h;
}

export type AppRole = "owner" | "admin" | "client";
/** Papel vem sempre da tabela separada (só o servidor grava); sem linha ou em erro = cliente. */
export async function appRole(projectId: string, endUserId: string): Promise<AppRole> {
  const { data } = await (await admin()).from("app_end_user_roles").select("role").eq("project_id", projectId).eq("end_user_id", endUserId);
  const roles = (data ?? []).map((r) => r.role);
  return roles.includes("owner") ? "owner" : roles.includes("admin") ? "admin" : "client";
}

const session = async (u: { id: string; project_id: string; name: string; email: string }, role?: AppRole) => {
  const r = role ?? (await appRole(u.project_id, u.id));
  return { s: await signToken({ u: u.id, p: u.project_id, k: "s", r }, secret(), SESSION_TTL), n: u.name, e: u.email, r };
};

export async function appSignup(projectId: string, name: string, email: string, password: string, ip: string) {
  await assertProject(projectId);
  const h = await assertIpQuota(projectId, ip);
  const { data, error } = await (await admin())
    .from("app_end_users")
    .insert({ project_id: projectId, name, email: email.toLowerCase(), password_hash: await hashPassword(password), ip_hash: h, last_login_at: new Date().toISOString() })
    .select("id,project_id,name,email")
    .single();
  if (error?.code === "23505") throw new AppAuthError(409, "E-mail já cadastrado. Entre com sua senha.");
  if (error || !data) throw new AppAuthError(500, "Não foi possível criar a conta");
  return session(data, "client"); // cadastro público nunca nasce com papel
}

export async function appLogin(projectId: string, email: string, password: string) {
  const db = await admin();
  const { data: u } = await db
    .from("app_end_users")
    .select("id,project_id,name,email,password_hash,failed_logins,locked_until")
    .eq("project_id", projectId)
    .eq("email", email.toLowerCase())
    .maybeSingle();
  if (!u) throw new AppAuthError(401, "E-mail ou senha incorretos");
  if (u.locked_until && new Date(u.locked_until).getTime() > Date.now())
    throw new AppAuthError(429, `Muitas tentativas. Tente de novo em ${APP_LOCK_MINUTES} minutos.`);
  if (!u.password_hash) throw new AppAuthError(400, "Esta conta usa Entrar com Google.");
  if (!(await verifyPassword(password, u.password_hash))) {
    const f = (u.failed_logins ?? 0) + 1;
    await db
      .from("app_end_users")
      .update(f >= APP_MAX_FAILED_LOGINS ? { failed_logins: 0, locked_until: new Date(Date.now() + APP_LOCK_MINUTES * 60_000).toISOString() } : { failed_logins: f })
      .eq("id", u.id);
    throw new AppAuthError(401, "E-mail ou senha incorretos");
  }
  await db.from("app_end_users").update({ failed_logins: 0, locked_until: null, last_login_at: new Date().toISOString() }).eq("id", u.id);
  return session(u);
}

const PROFILE_COLS = "id,project_id,name,email,avatar_path,theme,locale";
const AVATARS = "saas-attachments";
type ProfileRow = { id: string; project_id: string; name: string; email: string; avatar_path: string | null; theme: string; locale: string };
/** Foto sai por endereço temporário (7 dias) do armazenamento privado; nunca o caminho interno. */
async function profileOf(u: ProfileRow) {
  const signed = u.avatar_path ? await (await admin()).storage.from(AVATARS).createSignedUrl(u.avatar_path, 60 * 60 * 24 * 7) : null;
  return { n: u.name, e: u.email, r: await appRole(u.project_id, u.id), t: u.theme ?? "app", l: u.locale ?? "pt-BR", ph: signed?.data?.signedUrl ?? null };
}
async function sessionAccount(token: string) {
  const p = await verifyToken<{ u: string; p: string; k: string }>(token, secret());
  if (!p || p.k !== "s") throw new AppAuthError(401, "Sessão expirada");
  const { data: u } = await (await admin()).from("app_end_users").select(PROFILE_COLS).eq("id", p.u).eq("project_id", p.p).maybeSingle();
  if (!u) throw new AppAuthError(401, "Sessão expirada");
  return u as ProfileRow;
}

export async function appMe(token: string) {
  return profileOf(await sessionAccount(token));
}

/** Só o dono (papel lido do banco, nunca do token) lista as contas do app: nome, e-mail, papel e data — nunca o conteúdo delas. */
export async function appAccounts(token: string) {
  const u = await sessionAccount(token), db = await admin();
  if ((await appRole(u.project_id, u.id)) !== "owner") throw new AppAuthError(403, "Área restrita ao dono do app");
  const { consumeRateLimit } = await import("@/lib/security/rate-limit.server");
  if (!(await consumeRateLimit("api:public", `app-accounts:${u.id}`, { max: 30, windowSeconds: 60 })).allowed) throw new AppAuthError(429, "Muitas consultas seguidas. Tente em instantes.");
  const { data: users, error } = await db.from("app_end_users").select("id,name,email,created_at").eq("project_id", u.project_id).order("created_at", { ascending: false }).limit(500);
  if (error) throw new AppAuthError(500, "Não foi possível carregar as contas");
  const { data: roles } = await db.from("app_end_user_roles").select("end_user_id,role").eq("project_id", u.project_id);
  const role = (id: string): AppRole => { const r = (roles ?? []).filter((x) => x.end_user_id === id).map((x) => x.role); return r.includes("owner") ? "owner" : r.includes("admin") ? "admin" : "client"; };
  return { accounts: (users ?? []).map((x) => ({ n: x.name, e: x.email, r: role(x.id), c: x.created_at, me: x.id === u.id })) };
}

/** A própria conta altera só nome, foto, tema e idioma; papel e e-mail nunca passam por aqui. `ph: null` remove a foto. */
export async function appProfile(token: string, patch: { n?: string | undefined; t?: string | undefined; l?: string | undefined; ph?: string | null | undefined }) {
  const u = await sessionAccount(token), db = await admin();
  const { consumeRateLimit } = await import("@/lib/security/rate-limit.server");
  if (!(await consumeRateLimit("api:public", `app-profile:${u.id}`, { max: 20, windowSeconds: 60 })).allowed) throw new AppAuthError(429, "Muitas alterações seguidas. Tente em instantes.");
  const next: { name?: string; theme?: string; locale?: string; avatar_path?: string | null } = {};
  if (patch.n) next.name = patch.n;
  if (patch.t) next.theme = patch.t;
  if (patch.l) next.locale = patch.l;
  if (typeof patch.ph === "string") {
    let bytes: Uint8Array;
    try { bytes = Uint8Array.from(atob(patch.ph), (c) => c.charCodeAt(0)); } catch { throw new AppAuthError(400, "Foto inválida"); }
    const mime = avatarMime(bytes);
    if (!mime) throw new AppAuthError(400, "Use uma foto PNG, JPG ou WebP de até 2 MB.");
    const path = `${u.project_id}/${u.id}/avatar-${crypto.randomUUID()}`;
    const up = await db.storage.from(AVATARS).upload(path, bytes, { contentType: mime, upsert: false });
    if (up.error) throw new AppAuthError(503, "Não foi possível enviar a foto");
    next.avatar_path = path;
  } else if (patch.ph === null) next.avatar_path = null;
  if (!Object.keys(next).length) return profileOf(u);
  const { data: saved, error } = await db.from("app_end_users").update(next).eq("id", u.id).eq("project_id", u.project_id).select(PROFILE_COLS).single();
  if (error || !saved) {
    if (next.avatar_path) await db.storage.from(AVATARS).remove([next.avatar_path]);
    throw new AppAuthError(500, "Não foi possível salvar");
  }
  // A foto anterior só sai depois que a nova ficou gravada na conta.
  if ("avatar_path" in next && u.avatar_path) await db.storage.from(AVATARS).remove([u.avatar_path]);
  return profileOf(saved as ProfileRow);
}

/**
 * Dono do app = criador do projeto, comprovado pela sessão da Nexora (nunca pelo cadastro público).
 * Conta com senha e o mesmo e-mail só é promovida se o dono também estiver com ela aberta (`presented`),
 * porque o cadastro público não confirma e-mail. `same` diz se a sessão apresentada já é a do dono.
 */
export async function appOwnerSession(projectId: string, nexoraUserId: string, presented: string | null) {
  const db = await admin();
  const { data: project } = await db.from("ai_builder_projects").select("id,user_id,deleted_at").eq("id", projectId).maybeSingle();
  if (!project || project.deleted_at || project.user_id !== nexoraUserId) throw new AppAuthError(404, "App não encontrado");
  const claims = presented ? await verifyToken<{ u: string; p: string; k: string }>(presented, secret()) : null;
  const open = claims && claims.k === "s" && claims.p === projectId ? claims.u : null;
  const cols = "id,project_id,name,email,password_hash";
  const ownerRow = () => db.from("app_end_user_roles").select("end_user_id").eq("project_id", projectId).eq("role", "owner").maybeSingle();
  const done = async (id: string) => {
    const { data: u } = await db.from("app_end_users").select(cols).eq("id", id).eq("project_id", projectId).maybeSingle();
    if (!u) throw new AppAuthError(500, "Não foi possível abrir a conta do dono");
    return { pending: false as const, same: open === u.id, session: await session(u, "owner") };
  };
  const { data: held } = await ownerRow();
  if (held) return done(held.end_user_id);
  const { data: nx } = await db.auth.admin.getUserById(nexoraUserId);
  const email = nx?.user?.email?.toLowerCase();
  if (!email || !nx?.user?.email_confirmed_at) throw new AppAuthError(403, "Confirme o e-mail da sua conta Nexora para entrar como dono.");
  let { data: u } = await db.from("app_end_users").select(cols).eq("project_id", projectId).eq("email", email).maybeSingle();
  if (u?.password_hash && open !== u.id) return { pending: true as const, same: false, session: null };
  if (!u) {
    const meta = (nx.user.user_metadata ?? {}) as Record<string, unknown>;
    const name = String(meta["full_name"] ?? meta["name"] ?? email.split("@")[0]).trim().slice(0, 80) || "Dono";
    const ins = await db.from("app_end_users").insert({ project_id: projectId, email, name, last_login_at: new Date().toISOString() }).select(cols).single();
    if (ins.error || !ins.data) throw new AppAuthError(409, "Não foi possível criar a conta do dono. Tente de novo.");
    u = ins.data;
  }
  const grant = await db.from("app_end_user_roles").insert({ project_id: projectId, end_user_id: u.id, role: "owner" });
  if (grant.error && grant.error.code !== "23505") throw new AppAuthError(500, "Não foi possível definir o dono");
  const { data: now } = await ownerRow(); // índice único: só existe um dono por app, mesmo em chamadas simultâneas
  if (!now) throw new AppAuthError(500, "Não foi possível definir o dono");
  return done(now.end_user_id);
}

/** Só volta para a própria Nexora ou para domínios publicados deste app (evita redirecionamento aberto). */
export async function isAllowedReturn(ret: string, projectId: string, ownOrigins: string[]) {
  let url: URL;
  try {
    url = new URL(ret);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.hostname !== "localhost") return false;
  const host = normalizeHostname(url.host);
  if (ownOrigins.some((o) => normalizeHostname(o) === host)) return true;
  const { data } = await (await admin())
    .from("published_sites")
    .select("slug,primary_domain")
    .eq("project_id", projectId);
  return (data ?? []).some(
    (s) => normalizeHostname(nexoraSubdomainUrl(s.slug)) === host || normalizeHostname(s.primary_domain ?? "") === host,
  );
}

export async function googleStartUrl(projectId: string, ret: string, ownOrigins: string[]) {
  await assertProject(projectId);
  if (!(await isAllowedReturn(ret, projectId, ownOrigins))) throw new AppAuthError(400, "Endereço de retorno inválido");
  const state = "app." + (await signToken({ p: projectId, r: ret, k: "g" }, secret(), 600));
  const { clientId } = clientCreds("google");
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: CALLBACK_URL(),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

/** Retorno do Google (estado começa com "app."): cria/entra na conta e volta ao app com a sessão no fragmento. */
export async function googleCallback(state: string, code: string | null, ip: string): Promise<string> {
  const st = await verifyToken<{ p: string; r: string; k: string }>(state.slice(4), secret());
  if (!st || st.k !== "g") throw new AppAuthError(400, "Sessão de login expirou");
  const back = (frag: string) => `${st.r.split("#")[0]}#${frag}`;
  try {
    if (!code) return back("nx_err=" + encodeURIComponent("Login com Google cancelado"));
    const { clientId, clientSecret } = clientCreds("google");
    const r = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: clientId, client_secret: clientSecret, redirect_uri: CALLBACK_URL(), grant_type: "authorization_code" }),
    });
    if (!r.ok) throw new AppAuthError(502, "Google recusou o login");
    const { id_token } = (await r.json()) as { id_token?: string };
    // id_token veio direto do Google por TLS (OIDC §3.1.3.7): basta conferir aud/emissor/e-mail.
    const c = JSON.parse(atob(String(id_token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as {
      aud?: string; iss?: string; sub?: string; email?: string; email_verified?: boolean; name?: string;
    };
    if (c.aud !== clientId || !/accounts\.google\.com$/.test(c.iss ?? "") || !c.sub || !c.email || !c.email_verified)
      throw new AppAuthError(400, "Conta Google não verificada");
    const db = await admin();
    const email = c.email.toLowerCase();
    let { data: u } = await db
      .from("app_end_users")
      .select("id,project_id,name,email,google_sub")
      .eq("project_id", st.p)
      .eq("email", email)
      .maybeSingle();
    if (u) {
      await db.from("app_end_users").update({ google_sub: u.google_sub ?? c.sub, last_login_at: new Date().toISOString() }).eq("id", u.id);
    } else {
      const h = await assertIpQuota(st.p, ip);
      const ins = await db
        .from("app_end_users")
        .insert({ project_id: st.p, email, name: (c.name || email.split("@")[0]).slice(0, 80), google_sub: c.sub, ip_hash: h, last_login_at: new Date().toISOString() })
        .select("id,project_id,name,email,google_sub")
        .single();
      if (ins.error || !ins.data) throw new AppAuthError(500, "Não foi possível criar a conta");
      u = ins.data;
    }
    return back("nx_s=" + (await session(u)).s);
  } catch (e) {
    return back("nx_err=" + encodeURIComponent(e instanceof AppAuthError ? e.message : "Falha no login com Google"));
  }
}
