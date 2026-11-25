import { z } from "zod";
import { httpRequestSchema, type JsonValue } from "./http-request";

export const WEBHOOK_MAX_BYTES = 64 * 1024;
export const WEBHOOK_CLOCK_SECONDS = 300;
const unsafe = new Set(["__proto__", "constructor", "prototype"]);
const path = z.string().regex(/^[A-Za-z_][\w-]*(?:\.[A-Za-z_][\w-]*){0,9}$/).max(200)
  .refine((s) => s.split(".").every((p) => !unsafe.has(p)));
export const webhookBindingsSchema = z.array(z.object({
  stepId: z.string().regex(/^[A-Za-z][\w-]{0,79}$/), targetPath: path, eventPath: path,
}).strict()).max(20).superRefine((rows, ctx) => {
  const targets = new Set<string>();
  for (const row of rows) {
    const key = `${row.stepId}:${row.targetPath}`;
    if (targets.has(key)) ctx.addIssue({ code: "custom", message: "Campo de destino repetido." });
    targets.add(key);
  }
});
export type WebhookBinding = z.infer<typeof webhookBindingsSchema>[number];
export const webhookHeadersSchema = z.object({
  timestamp: z.string().regex(/^\d{10}$/),
  eventId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/),
  signature: z.string().regex(/^sha256=[a-f0-9]{64}$/i),
});

export async function verifyWebhookSignature(secret: string, headers: unknown, raw: Uint8Array, now = Date.now()): Promise<boolean> {
  const parsed = webhookHeadersSchema.safeParse(headers);
  if (!parsed.success || Math.abs(Math.floor(now / 1000) - Number(parsed.data.timestamp)) > WEBHOOK_CLOCK_SECONDS) return false;
  const prefix = new TextEncoder().encode(`${parsed.data.timestamp}.${parsed.data.eventId}.`);
  const signed = new Uint8Array(prefix.length + raw.length);
  signed.set(prefix); signed.set(raw, prefix.length);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const signature = Uint8Array.from(parsed.data.signature.slice(7).match(/../g) ?? [], (b) => parseInt(b, 16));
  return crypto.subtle.verify("HMAC", key, signature, signed);
}

export function parseWebhookPayload(raw: Uint8Array): Record<string, JsonValue> {
  if (!raw.length || raw.length > WEBHOOK_MAX_BYTES) throw new Error("payload_size");
  const value: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
  if (!value || Array.isArray(value) || typeof value !== "object") throw new Error("payload_object");
  const queue = [{ value, depth: 0 }];
  let nodes = 0;
  while (queue.length) {
    const next = queue.pop();
    if (!next || ++nodes > 5000 || next.depth > 15) throw new Error("payload_complexity");
    if (next.value && typeof next.value === "object") {
      for (const [key, child] of Object.entries(next.value)) {
        if (unsafe.has(key)) throw new Error("payload_key");
        queue.push({ value: child, depth: next.depth + 1 });
      }
    } else if (typeof next.value === "number" && !Number.isFinite(next.value)) throw new Error("payload_number");
  }
  return value as Record<string, JsonValue>;
}

function readPath(value: unknown, key: string): unknown {
  let node = value;
  for (const part of path.parse(key).split(".")) {
    if (!node || typeof node !== "object" || Array.isArray(node) || !Object.hasOwn(node, part)) throw new Error("mapping_missing");
    node = (node as Record<string, unknown>)[part];
  }
  return node;
}

/** The event may replace only existing JSON body fields, never origin/auth/code. */
export function bindWebhookBody(def: unknown, bindings: WebhookBinding[], payload?: Record<string, JsonValue>): unknown {
  const copy = structuredClone(def);
  if (!copy || typeof copy !== "object" || !Array.isArray((copy as { steps?: unknown }).steps)) {
    if (bindings.length) throw new Error("mapping_workflow");
    return copy;
  }
  const steps = (copy as { steps: { id: string; kind: string; http?: Record<string, unknown> }[] }).steps;
  for (const binding of webhookBindingsSchema.parse(bindings)) {
    const step = steps.find((s) => s.id === binding.stepId && s.kind === "http_request");
    if (!step?.http) throw new Error("mapping_step");
    readPath(step.http["body"], binding.targetPath);
    if (!payload) continue;
    const value = readPath(payload, binding.eventPath);
    if (value !== null && !["string", "number", "boolean"].includes(typeof value)) throw new Error("mapping_scalar");
    if (typeof value === "string" && /\{\{|\}\}/.test(value)) throw new Error("mapping_template");
    const parts = binding.targetPath.split(".");
    const leaf = parts.pop();
    if (!leaf) throw new Error("mapping_path");
    const parent = parts.length ? readPath(step.http["body"], parts.join(".")) : step.http["body"];
    if (!parent || typeof parent !== "object") throw new Error("mapping_parent");
    (parent as Record<string, unknown>)[leaf] = value;
    httpRequestSchema.parse(step.http);
  }
  return copy;
}

/** Native webhook jobs stay within the after-response execution budget. */
export function assertWebhookAutomation(row: { schedule_kind: string; action_kind: string; workflow_def: unknown }): void {
  if (row.schedule_kind !== "manual") throw new Error("Use uma automação manual, sem agendamento simultâneo.");
  const steps = (row.workflow_def as { steps?: { kind: string; http?: { timeoutMs?: number }; retries?: number }[] } | null)?.steps ?? [];
  if (!steps.length) {
    if (!["reminder", "daily_organization", "weekly_review", "task_followup", "planning"].includes(row.action_kind)) throw new Error("Este tipo de automação ainda não aceita eventos externos.");
    return;
  }
  if (steps.length > 3 || steps.some((s) => !["http_request", "task", "notify", "validate"].includes(s.kind) || (s.retries ?? 0) > 0)) throw new Error("Eventos aceitam até 3 etapas HTTP, tarefa, aviso ou validação, sem repetição.");
}

export function webhookConfig(row: { workflow_def: unknown; action_kind: string; action_payload?: unknown; schedule_kind: string }): unknown {
  return { workflow_def: row.workflow_def, action_kind: row.action_kind, action_payload: row.action_payload ?? {}, schedule_kind: row.schedule_kind };
}

export function sameWebhookConfig(a: unknown, b: unknown): boolean {
  const stable = (v: unknown): string => JSON.stringify(v, (_key, value: unknown) => value && typeof value === "object" && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([x], [y]) => x.localeCompare(y))) : value);
  return stable(a) === stable(b);
}