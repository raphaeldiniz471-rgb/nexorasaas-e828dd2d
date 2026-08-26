/**
 * NEXORA — helper de cliente para a política de contas por IP.
 *
 * O sinal de dispositivo é apenas uma camada COMPLEMENTAR (não invasivo:
 * plataforma, idioma e fuso). A regra absoluta continua sendo o IP, validado
 * exclusivamente no servidor. Nada aqui é fonte da verdade.
 */
import { supabase } from "@/integrations/supabase/client";
import { enforceSignupIpPolicy } from "@/lib/signup-guard.functions";
import { IP_LIMIT_MESSAGE, IP_LIMIT_DETAIL } from "@/lib/signup-ip-policy";

export function deviceSignal(): string {
  if (typeof window === "undefined") return "";
  const nav = window.navigator;
  return [
    nav.platform ?? "",
    nav.language ?? "",
    String(nav.hardwareConcurrency ?? ""),
    String(window.screen?.width ?? ""),
    String(window.screen?.height ?? ""),
    String(new Date().getTimezoneOffset()),
  ].join("|");
}

/**
 * Confirma no backend que a conta autenticada respeita o limite de 2 contas
 * por IP. Se o backend bloquear, a conta já foi removida no servidor e a
 * sessão é encerrada aqui.
 */
export async function enforceIpPolicyOrSignOut(route: string): Promise<boolean> {
  try {
    const result = await enforceSignupIpPolicy({ data: { route, deviceSignal: deviceSignal() } });
    if (result.allowed) return true;
    await supabase.auth.signOut();
    return false;
  } catch {
    // Falha de rede não deve travar o login de contas já válidas.
    return true;
  }
}

export const IP_BLOCK_TOAST = { message: IP_LIMIT_MESSAGE, detail: IP_LIMIT_DETAIL };
