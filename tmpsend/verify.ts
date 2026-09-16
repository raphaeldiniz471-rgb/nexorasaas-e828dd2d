import { supabaseAdmin } from "../src/integrations/supabase/client.server";
import { sendEmailEventNow, deliverEvent, processEmailQueue, cancelPendingEvents, MAX_ATTEMPTS } from "../src/lib/email/engine.server";
import { scheduleRenewalReminders } from "../src/lib/email/renewal-scheduler.server";

const OWNER = "raphaeldiniz471@gmail.com";
const { data: list } = await supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 200 });
const user = list.users.find(u => u.email === OWNER);
if (!user) throw new Error("owner not found");
const uid = user.id;
const stamp = Date.now();

const events = [
  ["USER_CREATED", { }],
  ["SUBSCRIPTION_CREATED", { plan_name: "Nexora Pro", plan_price: "R$ 29,90", billing_cycle: "Mensal" }],
  ["SUBSCRIPTION_RENEWAL_REMINDER", { plan_name: "Nexora Pro", plan_price: "R$ 29,90", renewal_date: "22/09/2026", billing_cycle: "Mensal" }],
  ["SUBSCRIPTION_RENEWED", { plan_name: "Nexora Pro", amount: "R$ 29,90", renewal_date: "15/09/2026", next_renewal_date: "15/10/2026" }],
  ["PAYMENT_FAILED", { plan_name: "Nexora Pro", amount: "R$ 29,90", failure_reason: "Cartão recusado" }],
  ["SUBSCRIPTION_CANCELED", { plan_name: "Nexora Pro", access_until: "15/10/2026" }],
] as const;

for (const [type, payload] of events) {
  const ref = `verify-${type}-${stamp}`;
  const first = await sendEmailEventNow({ userId: uid, eventType: type as any, referenceId: ref, payload });
  const dup = await sendEmailEventNow({ userId: uid, eventType: type as any, referenceId: ref, payload });
  const { data } = await supabaseAdmin.from("email_events" as any).select("status,provider_message_id,template_key,attempts,email").eq("user_id", uid).eq("reference_id", ref).single();
  console.log(type, "| first:", first.queued, "| dup:", (dup as any).reason, "|", data);
}

// retry: template inválido -> tentativas até failed
const { data: bad } = await supabaseAdmin.from("email_events" as any).insert({
  user_id: uid, event_type: "USER_CREATED", email: OWNER, template_key: "nao-existe",
  payload: {}, status: "processing", reference_id: `retry-${stamp}`,
} as any).select("*").single();
let outcome = "";
for (let i = 0; i < MAX_ATTEMPTS + 1; i++) {
  const { data: row } = await supabaseAdmin.from("email_events" as any).select("*").eq("id", (bad as any).id).single();
  if ((row as any).status === "failed") break;
  await supabaseAdmin.from("email_events" as any).update({ status: "processing" } as any).eq("id", (bad as any).id);
  outcome = await deliverEvent({ ...(row as any) } as any);
}
const { data: after } = await supabaseAdmin.from("email_events" as any).select("status,attempts,error_message,failed_at").eq("id", (bad as any).id).single();
console.log("retry final:", outcome, after);

console.log("scheduler:", await scheduleRenewalReminders());
console.log("queue:", await processEmailQueue(10));
console.log("cancel pending:", await cancelPendingEvents({ userId: uid, eventType: "SUBSCRIPTION_RENEWAL_REMINDER" }));
