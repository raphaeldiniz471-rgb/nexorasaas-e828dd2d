/**
 * NEXORA — CADASTRO PROTEGIDO POR IP (máximo 2 contas por IP).
 *
 * O frontend nunca decide nada: apenas exibe o resultado do backend.
 * Fluxo: request → IP real (headers de infra) → hash → limite → reserva
 *        → criação da conta → vínculo IP ↔ conta → trial Pro.
 */
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { IP_LIMIT_MESSAGE, IP_LIMIT_DETAIL, MAX_ACCOUNTS_PER_IP } from "./signup-ip-policy";

export type SignupGuardResult =
  | { ok: true; needsConfirmation: boolean }
  | { ok: false; code: string; message: string; detail?: string };

type SignupInput = {
  email: string;
  password: string;
  fullName?: string;
  deviceSignal?: string;
  emailRedirectTo?: string;
};

/** Cadastro por e-mail/senha — única porta de entrada do fluxo normal. */
export const signupWithIpGuard = createServerFn({ method: "POST" })
  .inputValidator((input: SignupInput) => {
    const email = String(input?.email ?? "").trim().toLowerCase();
    const password = String(input?.password ?? "");
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("E-mail inválido.");
    if (password.length < 6) throw new Error("Senha muito curta. Use pelo menos 6 caracteres.");
    return {
      email,
      password,
      fullName: String(input?.fullName ?? "").slice(0, 120),
      deviceSignal: input?.deviceSignal ? String(input.deviceSignal).slice(0, 256) : null,
      emailRedirectTo: input?.emailRedirectTo ? String(input.emailRedirectTo).slice(0, 400) : null,
    };
  })
  .handler(async ({ data }): Promise<SignupGuardResult> => {
    const guard = await import("./signup-ip-guard.server");
    const reservation = await guard.reserveSignupSlot("auth:email_password", data.deviceSignal);
    if (!reservation.allowed) {
      return { ok: false, code: reservation.code, message: reservation.message, detail: reservation.detail };
    }

    const url = process.env["SUPABASE_URL"]!;
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"]!;
    const publicClient = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: ((input: URL | RequestInfo, init?: RequestInit) => {
          const h = new Headers(init?.headers);
          if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        }) as typeof fetch,
      },
    });

    try {
      const { data: signup, error } = await publicClient.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: { full_name: data.fullName },
          ...(data.emailRedirectTo ? { emailRedirectTo: data.emailRedirectTo } : {}),
        },
      });
      if (error) {
        await guard.releaseSignupSlot(reservation.claim, `signup_error:${error.message.slice(0, 120)}`);
        return { ok: false, code: "SIGNUP_FAILED", message: error.message };
      }
      const user = signup.user;
      if (!user) {
        await guard.releaseSignupSlot(reservation.claim, "signup_no_user");
        return { ok: false, code: "SIGNUP_FAILED", message: "Não foi possível criar a conta. Tente novamente." };
      }
      // E-mail já cadastrado: o Supabase devolve usuário obfuscado sem identidades.
      if ((user.identities?.length ?? 0) === 0) {
        await guard.releaseSignupSlot(reservation.claim, "email_exists");
        return {
          ok: false,
          code: "EMAIL_EXISTS",
          message: "Este e-mail já está cadastrado. Faça login ou recupere a senha.",
        };
      }

      await guard.commitSignupSlot(reservation.claim, user.id);
      return { ok: true, needsConfirmation: !signup.session };
    } catch (err) {
      await guard.releaseSignupSlot(reservation.claim, "unexpected");
      throw err;
    }
  });

/** Pré-checagem para fluxos externos (Google/OAuth) antes do redirect. */
export const checkSignupIpAllowance = createServerFn({ method: "POST" })
  .inputValidator((input: { deviceSignal?: string } | undefined) => ({
    deviceSignal: input?.deviceSignal ? String(input.deviceSignal).slice(0, 256) : null,
  }))
  .handler(async ({ data }): Promise<{ allowed: boolean; message?: string; detail?: string }> => {
    const guard = await import("./signup-ip-guard.server");
    const { count } = await guard.currentIpAccountCount(data.deviceSignal);
    if (count >= MAX_ACCOUNTS_PER_IP) {
      return { allowed: false, message: IP_LIMIT_MESSAGE, detail: IP_LIMIT_DETAIL };
    }
    return { allowed: true };
  });

/**
 * Vínculo obrigatório após qualquer fluxo alternativo (OAuth, magic link,
 * convite). Se o IP já tinha 2 contas, a conta recém-criada é REMOVIDA e o
 * trial Pro não é concedido.
 */
export const enforceSignupIpPolicy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { route?: string; deviceSignal?: string } | undefined) => ({
    route: String(input?.route ?? "auth:oauth").slice(0, 80),
    deviceSignal: input?.deviceSignal ? String(input.deviceSignal).slice(0, 256) : null,
  }))
  .handler(async ({ data, context }): Promise<{ allowed: boolean; message?: string; detail?: string }> => {
    const guard = await import("./signup-ip-guard.server");
    const result = await guard.enforceSignupForUser(context.userId, data.route, data.deviceSignal);
    if (result.allowed) return { allowed: true };
    return { allowed: false, message: IP_LIMIT_MESSAGE, detail: IP_LIMIT_DETAIL };
  });
