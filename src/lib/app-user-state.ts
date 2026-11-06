import { z } from "zod";

/** Only personal state, never payments, permissions or education grades. */
export const userStateKey = z.string().regex(/^(nx-ex-[a-z0-9-]{1,80}|nx-wk|nx-perfil|mod|entry:[a-z0-9:_-]{1,80})$/);
export const userStateRequest = z.object({
  p: z.string().uuid(),
  a: z.enum(["read", "write"]),
  key: userStateKey.optional(),
  value: z.json().optional(),
  mutation: z.string().uuid().optional(),
}).strict().superRefine((d, ctx) => {
  if (d.a === "write" && (!d.key || d.value === undefined || !d.mutation))
    ctx.addIssue({ code: "custom", message: "Registro incompleto" });
  if (d.value !== undefined && new TextEncoder().encode(JSON.stringify(d.value)).length > 131072)
    ctx.addIssue({ code: "custom", message: "Registro muito grande" });
});