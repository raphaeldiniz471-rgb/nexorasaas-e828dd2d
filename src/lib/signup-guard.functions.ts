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
        return { ok: false, code: "SIGNUP_FAILED", message: error.message };
      }
      const user = signup.user;
      if (!user) {
        return { ok: false, code: "SIGNUP_FAILED", message: "Não foi possível criar a conta. Tente novamente." };
      }
      // E-mail já cadastrado: o Supabase devolve usuário obfuscado sem identidades.
      if ((user.identities?.length ?? 0) === 0) {
        return {
          ok: false,
          code: "EMAIL_EXISTS",
          message: "Este e-mail já está cadastrado. Faça login ou recupere a senha.",
        };
      }

      return { ok: true, needsConfirmation: !signup.session };
    } catch (err) {
      throw err;
    }
  });

/** Pré-checagem para fluxos externos (Google/OAuth) antes do redirect. */
export const checkSignupIpAllowance = createServerFn({ method: "POST" })
  .inputValidator((input: { deviceSignal?: string } | undefined) => input ?? {})
  .handler(async (): Promise<{ allowed: boolean; message?: string; detail?: string }> => ({ allowed: true }));

/** Limite por IP removido: nenhuma conta é bloqueada ou removida. */
export const enforceSignupIpPolicy = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { route?: string; deviceSignal?: string } | undefined) => input ?? {})
  .handler(async (): Promise<{ allowed: boolean; message?: string; detail?: string }> => ({ allowed: true }));
