import { runEngineV2, appItemNamesV2 } from "@/lib/nexora-engine-v2";
import { generateItemImagesV2, generateBrandVisualsV2 } from "@/lib/nexora-engine-v2/images.server";
import { extractAppAccountsV2, stripCredentialsV2 } from "@/lib/nexora-engine-v2/accounts";
import { provisionAppAccountsV2 } from "@/lib/nexora-engine-v2/accounts.server";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const OWNER_PW = process.argv[2]!, CLIENT_PW = process.argv[3]!;
const PROMPT = `Crie um e-commerce completo chamado Nexus Prime, loja de moda urbana com a faixa "Nexus Prime — estilo urbano, conforto e segurança em cada compra". Cor azul. Produtos: Camiseta Oversized Preta R$ 89,90; Calça Cargo Tática R$ 179,00; Moletom Hoodie Cinza R$ 199,00; Jaqueta Corta-Vento R$ 219,00; Short Dry-Fit R$ 79,90; Bermuda Sarja Bege R$ 119,00; Boné Strapback Preto R$ 69,90; Camisa Linho Branca R$ 149,00; Tênis Urban Run R$ 249,00.
Conta dono: dono.nexusprime@mynexora.org senha ${OWNER_PW}`;

const { data: list } = await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
const owner = list.users.find((u) => u.email === "raphaeldiniz471@gmail.com")!;
const { data: proj, error: pe } = await supabaseAdmin.from("ai_builder_projects").insert({ user_id: owner.id, name: "Nexus Prime", category: "ecommerce", source_prompt: stripCredentialsV2(PROMPT), status: "ready" } as never).select("id").single();
if (pe) throw pe;
const id = (proj as { id: string }).id;
const names = appItemNamesV2({ prompt: PROMPT, projectName: "Nexus Prime" });
console.log("itens", names.length);
const [itemImages, visuals] = await Promise.all([
  generateItemImagesV2({ prompt: PROMPT, projectId: id, brand: "Nexus Prime", items: names }),
  generateBrandVisualsV2({ prompt: PROMPT, projectId: id, brand: "Nexus Prime", modules: ["moda", "loja"] }).catch(() => null),
]);
console.log("fotos", Object.keys(itemImages).length);
console.log("contas", await provisionAppAccountsV2(id, extractAppAccountsV2(PROMPT)));
const { data: cli } = await supabaseAdmin.auth.admin.createUser({ email: "cliente.nexusprime@mynexora.org", password: CLIENT_PW, email_confirm: true });
console.log("cliente", !!cli?.user);
const v2 = runEngineV2({ prompt: stripCredentialsV2(PROMPT), projectName: "Nexus Prime", itemImages, visuals: visuals as never, cloud: { url: process.env.SUPABASE_URL!, key: process.env.SUPABASE_PUBLISHABLE_KEY!, app: id, pay: null } });
if (!v2.ok) throw new Error(v2.reason);
const { data: ver, error: ve } = await supabaseAdmin.from("ai_builder_versions").insert({ project_id: id, user_id: owner.id, version_number: 1, html: v2.html, prompt: "Nexus Prime" }).select("id").single();
if (ve) throw ve;
await supabaseAdmin.from("ai_builder_projects").update({ current_version_id: ver.id, published_version_id: ver.id, published_version_number: 1, published_at: new Date().toISOString() } as never).eq("id", id);
const { error: se } = await supabaseAdmin.from("published_sites").insert({ slug: "nexus-prime", user_id: owner.id, project_id: id, spec: { kind: "ai-builder", html: v2.html }, published_version_id: ver.id, published_at: new Date().toISOString(), last_published_at: new Date().toISOString() } as never);
if (se) throw se;
console.log("ok", id);
