import { describe, it, expect } from "vitest";
import { runEngineV2 } from "@/lib/nexora-engine-v2";
import { appAccent, pickListItems } from "@/lib/nexora-engine-v2/apps";
const P="Cria uma loja de roupa chamada Jl moda, ela deve ter botão de compra na cor preta, use a imagem anexada no banner e use nele o slogan Jl modas mais que roupas e uma tendência e tbm cria as roupas nas faixa dos 200 reais roupa 1: 200 roupa 2: 190 roupa 3: 150 e por ai vai";
it("x",()=>{const r:any=runEngineV2({prompt:P});const d=JSON.parse(r.html.match(/id="nx-data">(.*?)<\/script>/)[1]);console.log(d.brand,"|",d.lead,"|",JSON.stringify(d.items),appAccent(P));});
