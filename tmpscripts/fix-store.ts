import { supabaseAdmin } from "@/integrations/supabase/client.server";
const A = ".nx-line{grid-template-columns:56px 1fr!important}";
const B = A + ".nx-line .nx-qty,.nx-line>b{grid-column:2}.nx-ship{flex-direction:column;align-items:flex-start;gap:.15rem;padding:.6rem 1rem}";
const { data } = await supabaseAdmin.from("published_sites").select("spec").eq("slug", "nexus-prime").single();
const spec = data!.spec as { kind: string; html: string };
const html = spec.html.replace(A, B);
await supabaseAdmin.from("published_sites").update({ spec: { ...spec, html } }).eq("slug", "nexus-prime");
await supabaseAdmin.from("ai_builder_versions").update({ html }).eq("project_id", "645d7c44-504b-4d52-b9de-0de66e85ac75");
console.log(html.includes(B));
