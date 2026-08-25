import { composeUI } from "../src/lib/ui-composer.server";
import { detectNiche } from "../src/lib/niche-library.server";
import { officialFrontendManifest } from "../src/lib/__tests__/helpers/official-chain";
const pack = detectNiche("Crie um SaaS de academia profissional");
const spec = { systemType: "saas", intention: { niche: pack?.key ?? null }, entities: [{ name: "aluno" }], blueprint: { pages: [] }, frontend: officialFrontendManifest(["/dashboard", "/operacoes"]) } as never;
const out: any = composeUI(spec, "saas", pack ?? undefined);
const home = out.blueprint.pages.find((p: any) => (p.slug || "") === "home" || !p.slug);
console.log(JSON.stringify(home.sections.map((s: any) => ({ k: s.kind, props: s.kind === "cta" || s.kind === "hero" ? s.props : undefined })), null, 1).slice(0, 2500));
