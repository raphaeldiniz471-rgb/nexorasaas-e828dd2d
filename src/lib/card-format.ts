/** Máscaras e validações de cartão (client-side) + device fingerprint do provedor. */
import { useEffect, useState } from "react";

export const onlyDigits = (v: string) => v.replace(/\D/g, "");

export function maskCardNumber(v: string) {
  const d = onlyDigits(v).slice(0, 19);
  const amex = /^3[47]/.test(d);
  const groups = amex ? [4, 6, 5] : [4, 4, 4, 4, 3];
  const out: string[] = [];
  let i = 0;
  for (const g of groups) {
    if (i >= d.length) break;
    out.push(d.slice(i, i + g));
    i += g;
  }
  return out.join(" ");
}

export function maskExpiry(v: string) {
  let d = onlyDigits(v).slice(0, 4);
  if (d.length === 1 && Number(d) > 1) d = `0${d}`;
  if (d.length >= 3) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return d;
}

export function maskCpf(v: string) {
  const d = onlyDigits(v).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d{1,2})$/, ".$1-$2");
}

export function luhnValid(num: string) {
  const d = onlyDigits(num);
  if (d.length < 13) return false;
  let sum = 0;
  let alt = false;
  for (let i = d.length - 1; i >= 0; i--) {
    let n = Number(d[i]);
    if (alt) { n *= 2; if (n > 9) n -= 9; }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function cpfValid(v: string) {
  const d = onlyDigits(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let s = 0;
    for (let i = 0; i < len; i++) s += Number(d[i]) * (len + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

export function expiryValid(v: string) {
  const [mm, yy] = v.split("/");
  if (!mm || !yy || mm.length !== 2 || (yy.length !== 2 && yy.length !== 4)) return false;
  const m = Number(mm);
  if (m < 1 || m > 12) return false;
  const year = yy.length === 2 ? 2000 + Number(yy) : Number(yy);
  const end = new Date(year, m, 1).getTime();
  return end > Date.now();
}

/** Carrega o script de segurança do provedor e devolve o device id (antifraude). */
export function useDeviceId() {
  const [deviceId, setDeviceId] = useState<string | undefined>();
  useEffect(() => {
    const w = window as unknown as { MP_DEVICE_SESSION_ID?: string };
    if (w.MP_DEVICE_SESSION_ID) { setDeviceId(w.MP_DEVICE_SESSION_ID); return; }
    if (!document.getElementById("mp-security-js")) {
      const s = document.createElement("script");
      s.id = "mp-security-js";
      s.src = "https://www.mercadopago.com/v2/security.js";
      s.setAttribute("view", "checkout");
      document.body.appendChild(s);
    }
    const t = setInterval(() => {
      if (w.MP_DEVICE_SESSION_ID) { setDeviceId(w.MP_DEVICE_SESSION_ID); clearInterval(t); }
    }, 400);
    const stop = setTimeout(() => clearInterval(t), 8000);
    return () => { clearInterval(t); clearTimeout(stop); };
  }, []);
  return deviceId;
}
