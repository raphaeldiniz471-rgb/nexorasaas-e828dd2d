import { runEngineV2 } from "../src/lib/nexora-engine-v2/index";
import { generateBrandVisualsV2, generateItemImagesV2 } from "../src/lib/nexora-engine-v2/images.server";
import { pickListItems } from "../src/lib/nexora-engine-v2/apps";
import { stripCredentialsV2 } from "../src/lib/nexora-engine-v2/accounts";
import { writeFileSync } from "fs";
const id = "645d7c44-504b-4d52-b9de-0de66e85ac75";
const prompt = process.env.P!;
const names = pickListItems(prompt).map((x) => x.name);
const [itemImages, visuals] = await Promise.all([
  generateItemImagesV2({ prompt, projectId: id, brand: "Nexus Prime", items: names }),
  generateBrandVisualsV2({ prompt, projectId: id, brand: "Nexus Prime", modules: [], kind: "store" }),
]);
console.log("imgs", Object.keys(itemImages).length, "hero", !!visuals.hero, "logo", !!visuals.logo);
const v2 = runEngineV2({ prompt: stripCredentialsV2(prompt), projectName: "Nexus Prime", images: [], itemImages, visuals, cloud: { url: process.env.SUPABASE_URL!, key: process.env.SUPABASE_PUBLISHABLE_KEY!, app: id, pay: null } } as any);
console.log("ok", v2.ok, (v2 as any).reason);
if (v2.ok) writeFileSync("/tmp/nexus.html", (v2 as any).html);
