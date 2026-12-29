// OAuth real por usuário para TikTok e Instagram (server-only).
// Tokens ficam criptografados em social_account_tokens (service_role apenas).
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const GATEWAYLESS = true; // chamadas diretas às APIs oficiais com o token do próprio usuário

function secret(): Buffer {
  const raw = process.env["SOCIAL_TOKEN_SECRET"];
  if (!raw) throw new Error("SOCIAL_TOKEN_SECRET não configurado.");
  return createHash("sha256").update(raw).digest();
}

export function encryptToken(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", secret(), iv);
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64");
}

export function decryptToken(stored: string): string {
  const buf = Buffer.from(stored, "base64");
  const d = createDecipheriv("aes-256-gcm", secret(), buf.subarray(0, 12));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
}

// ---- state assinado (anti-CSRF) ----
export type OAuthState = { uid: string; platform: "tiktok" | "instagram"; accountId: string; ts: number };

export function signState(s: OAuthState): string {
  const payload = Buffer.from(JSON.stringify(s)).toString("base64url");
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyState(state: string): OAuthState {
  if (typeof state !== "string" || !state) throw new Error("Estado de autorização inválido.");
  const parts = state.split(".");
  if (parts.length !== 2) throw new Error("Estado de autorização inválido.");
  const [payload, sig] = parts;
  if (!payload || !sig) throw new Error("Estado de autorização inválido.");

  const received = Buffer.from(sig, "base64url");
  const expected = createHmac("sha256", secret()).update(payload).digest();
  if (received.length !== expected.length || !timingSafeEqual(received, expected))
    throw new Error("Estado de autorização inválido.");

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw new Error("Estado de autorização inválido.");
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
    throw new Error("Estado de autorização inválido.");

  const s = parsed as Partial<OAuthState>;
  const isUuid = (value: unknown) => typeof value === "string"
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
  if (!isUuid(s.uid) || !isUuid(s.accountId)
    || (s.platform !== "tiktok" && s.platform !== "instagram")
    || !Number.isSafeInteger(s.ts) || (s.ts as number) <= 0)
    throw new Error("Estado de autorização inválido.");

  const now = Date.now();
  if ((s.ts as number) > now + 60_000)
    throw new Error("Estado de autorização inválido.");
  if (now - (s.ts as number) > 15 * 60 * 1000)
    throw new Error("Autorização expirada. Tente conectar de novo.");
  return s as OAuthState;
}

// ---- provedores ----
export function oauthCredentials(platform: "tiktok" | "instagram") {
  if (platform === "tiktok") {
    // Client key é público (vai na URL de autorização); o secret continua só no servidor.
    const id = process.env["TIKTOK_CLIENT_KEY"]?.trim() || "";
    const sec = process.env["TIKTOK_CLIENT_SECRET"]?.trim();
    if (!id || !sec || id.length < 5 || sec.length < 5) throw new Error("O aplicativo do TikTok ainda não foi configurado pela Nexora.");
    return { id, sec };
  }
  const id = process.env["INSTAGRAM_APP_ID"];
  const sec = process.env["INSTAGRAM_APP_SECRET"];
  if (!id || !sec || id.length < 5 || sec.length < 5) throw new Error("O aplicativo do Instagram ainda não foi configurado pela Nexora.");
  return { id, sec };
}

export function authorizationUrl(platform: "tiktok" | "instagram", redirectUri: string, state: string): string {
  const { id } = oauthCredentials(platform);
  if (platform === "tiktok") {
    const p = new URLSearchParams({
      client_key: id, response_type: "code", scope: "user.info.basic,video.publish",
      redirect_uri: redirectUri, state,
    });
    return `https://www.tiktok.com/v2/auth/authorize/?${p}`;
  }
  const p = new URLSearchParams({
    client_id: id, response_type: "code",
    scope: "instagram_business_basic,instagram_business_content_publish",
    redirect_uri: redirectUri, state,
  });
  return `https://api.instagram.com/oauth/authorize?${p}`;
}

type TokenResult = { accessToken: string; refreshToken: string | null; expiresAt: string | null; externalUserId: string | null; handle: string | null };

export async function exchangeCode(platform: "tiktok" | "instagram", code: string, redirectUri: string): Promise<TokenResult> {
  const { id, sec } = oauthCredentials(platform);
  if (platform === "tiktok") {
    const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_key: id, client_secret: sec, code, grant_type: "authorization_code", redirect_uri: redirectUri }),
    });
    const j: any = await res.json().catch(() => ({}));
    if (!res.ok || !j.access_token) throw new Error(`TikTok recusou a autorização: ${j.error_description ?? j.error ?? res.status}`);
    let handle: string | null = null;
    const me = await fetch("https://open.tiktokapis.com/v2/user/info/?fields=open_id,username,display_name", {
      headers: { Authorization: `Bearer ${j.access_token}` },
    });
    const mj: any = await me.json().catch(() => ({}));
    handle = mj?.data?.user?.username ? `@${mj.data.user.username}` : null;
    return {
      accessToken: j.access_token, refreshToken: j.refresh_token ?? null,
      expiresAt: j.expires_in ? new Date(Date.now() + j.expires_in * 1000).toISOString() : null,
      externalUserId: j.open_id ?? null, handle,
    };
  }
  // Instagram (API com Login do Instagram)
  const res = await fetch("https://api.instagram.com/oauth/access_token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: id, client_secret: sec, code, grant_type: "authorization_code", redirect_uri: redirectUri }),
  });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || !j.access_token) throw new Error(`Instagram recusou a autorização: ${j.error_message ?? j.error_type ?? res.status}`);
  // troca por token de longa duração (60 dias)
  const ll = await fetch(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(sec)}&access_token=${encodeURIComponent(j.access_token)}`);
  const lj: any = await ll.json().catch(() => ({}));
  const token = lj.access_token ?? j.access_token;
  const me = await fetch(`https://graph.instagram.com/v21.0/me?fields=user_id,username&access_token=${encodeURIComponent(token)}`);
  const mj: any = await me.json().catch(() => ({}));
  return {
    accessToken: token, refreshToken: null,
    expiresAt: lj.expires_in ? new Date(Date.now() + lj.expires_in * 1000).toISOString() : null,
    externalUserId: String(mj?.user_id ?? j.user_id ?? "") || null,
    handle: mj?.username ? `@${mj.username}` : null,
  };
}

/** Renova o token se estiver perto de expirar; devolve token válido ou null se precisar reconectar. */
export async function validAccessToken(admin: any, account: any): Promise<string | null> {
  const { data: row } = await admin.from("social_account_tokens").select("*").eq("account_id", account.id).maybeSingle();
  if (!row) return null;
  const soon = Date.now() + 10 * 60 * 1000;
  if (!row.expires_at || new Date(row.expires_at).getTime() > soon) return decryptToken(row.access_token_ciphertext);
  try {
    if (account.platform === "tiktok" && row.refresh_token_ciphertext) {
      const { id, sec } = oauthCredentials("tiktok");
      const res = await fetch("https://open.tiktokapis.com/v2/oauth/token/", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_key: id, client_secret: sec, grant_type: "refresh_token", refresh_token: decryptToken(row.refresh_token_ciphertext) }),
      });
      const j: any = await res.json().catch(() => ({}));
      if (!res.ok || !j.access_token) return null;
      await admin.from("social_account_tokens").update({
        access_token_ciphertext: encryptToken(j.access_token),
        refresh_token_ciphertext: j.refresh_token ? encryptToken(j.refresh_token) : row.refresh_token_ciphertext,
        expires_at: j.expires_in ? new Date(Date.now() + j.expires_in * 1000).toISOString() : null,
        updated_at: new Date().toISOString(),
      }).eq("account_id", account.id);
      return j.access_token;
    }
    if (account.platform === "instagram") {
      const res = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(decryptToken(row.access_token_ciphertext))}`);
      const j: any = await res.json().catch(() => ({}));
      if (!res.ok || !j.access_token) return null;
      await admin.from("social_account_tokens").update({
        access_token_ciphertext: encryptToken(j.access_token),
        expires_at: j.expires_in ? new Date(Date.now() + j.expires_in * 1000).toISOString() : null,
        updated_at: new Date().toISOString(),
      }).eq("account_id", account.id);
      return j.access_token;
    }
  } catch {
    return null;
  }
  return null;
}

// ---- publicação com o token do próprio usuário ----
export async function publishTikTokWithToken(
  token: string,
  creative: { title: string; mime_type: string; content_base64: string },
  text: string,
) {
  if (!creative.mime_type.startsWith("video/")) return { status: "failed" as const, error: "O TikTok aceita apenas vídeos." };
  const privacyLevels = ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"] as const;
  const configuredPrivacy = process.env["TIKTOK_PRIVACY_LEVEL"];
  const privacyLevel = privacyLevels.find((level) => level === configuredPrivacy) ?? "PUBLIC_TO_EVERYONE";
  const bytes = Buffer.from(creative.content_base64, "base64");
  const init = await fetch("https://open.tiktokapis.com/v2/post/publish/video/init/", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      post_info: { title: text.slice(0, 2200), privacy_level: privacyLevel },
      source_info: { source: "FILE_UPLOAD", video_size: bytes.length, chunk_size: bytes.length, total_chunk_count: 1 },
    }),
  });
  const j: any = await init.json().catch(() => ({}));
  if (!init.ok || j?.error?.code !== "ok") {
    const code = j?.error?.code ?? "";
    if (code === "unaudited_client_can_only_post_to_private_accounts")
      return { status: "failed" as const, error: "O aplicativo TikTok ainda não foi aprovado para publicação pública. Durante a auditoria, a API restringe a publicação a contas privadas; após a aprovação, a publicação pública poderá ser habilitada." };
    return { status: "failed" as const, error: `TikTok recusou [${init.status}] ${code}: ${(j?.error?.message ?? "").slice(0, 160)}` };
  }
  const url = j?.data?.upload_url;
  if (!url) return { status: "failed" as const, error: "TikTok não retornou endereço de envio." };
  const up = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": creative.mime_type, "Content-Range": `bytes 0-${bytes.length - 1}/${bytes.length}` },
    body: bytes,
  });
  if (!up.ok) return { status: "failed" as const, error: `Envio ao TikTok falhou [${up.status}]` };
  return { status: "published" as const, error: null };
}

export async function publishInstagramWithToken(
  admin: any,
  account: any,
  token: string,
  creative: { title: string; mime_type: string; content_base64: string },
  caption: string,
) {
  const isVideo = creative.mime_type.startsWith("video/");
  const isImage = creative.mime_type.startsWith("image/");
  if (!isVideo && !isImage) return { status: "failed" as const, error: "O Instagram aceita apenas imagens ou vídeos." };
  // Instagram exige URL pública da mídia: enviamos ao bucket e geramos URL assinada.
  const path = `${account.user_id}/${account.id}/${Date.now()}`;
  const bytes = Buffer.from(creative.content_base64, "base64");
  const up = await admin.storage.from("social-publish").upload(path, bytes, { contentType: creative.mime_type, upsert: false });
  if (up.error) return { status: "failed" as const, error: `Falha ao preparar a mídia: ${up.error.message}` };
  const signed = await admin.storage.from("social-publish").createSignedUrl(path, 3600);
  if (!signed.data?.signedUrl) return { status: "failed" as const, error: "Não consegui gerar o endereço da mídia." };
  const igUser = account.external_user_id;
  const base = `https://graph.instagram.com/v21.0/${igUser}`;
  const body: Record<string, string> = { caption: caption.slice(0, 2200), access_token: token };
  if (isVideo) { body.media_type = "REELS"; body.video_url = signed.data.signedUrl; }
  else body.image_url = signed.data.signedUrl;
  const create = await fetch(`${base}/media`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(body),
  });
  const cj: any = await create.json().catch(() => ({}));
  if (!create.ok || !cj.id) return { status: "failed" as const, error: `Instagram recusou a mídia: ${(cj?.error?.message ?? create.status).toString().slice(0, 180)}` };
  if (isVideo) {
    // vídeo precisa terminar o processamento antes de publicar
    for (let i = 0; i < 10; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      const st = await fetch(`https://graph.instagram.com/v21.0/${cj.id}?fields=status_code&access_token=${encodeURIComponent(token)}`);
      const sj: any = await st.json().catch(() => ({}));
      if (sj?.status_code === "FINISHED") break;
      if (sj?.status_code === "ERROR") return { status: "failed" as const, error: "O Instagram não conseguiu processar o vídeo." };
    }
  }
  const pub = await fetch(`${base}/media_publish`, {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ creation_id: cj.id, access_token: token }),
  });
  const pj: any = await pub.json().catch(() => ({}));
  if (!pub.ok || !pj.id) return { status: "failed" as const, error: `Instagram recusou a publicação: ${(pj?.error?.message ?? pub.status).toString().slice(0, 180)}` };
  await admin.storage.from("social-publish").remove([path]).catch(() => {});
  return { status: "published" as const, error: null };
}

export { GATEWAYLESS };
