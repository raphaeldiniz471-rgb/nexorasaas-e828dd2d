import { pickListItems } from "./apps";
import { test, expect } from "vitest";
test("burger", () => {
  const p = `Crie um aplicativo.\n\nCardápio inicial com produtos e valores:\n1. Smash Burger Clássico - R$ 28,90 (Pão brioche, queijo)\n2. Bacon Trufado Supreme - R$ 36,90 (Pão australiano)\n3. Barbecue Crispy - R$ 34,90 (x)\n4. Batata Rústica com Alecrim - R$ 18,90 (y)\n5. Onion Rings Crocantes - R$ 21,90 (z)\n6. Refrigerante Lata 350ml - R$ 7,50 (Coca)\n\nFuncionalidades:\n- Modal: seleção de adicionais (Bacon extra +R$ 5,00, Queijo extra +R$ 4,00)\n- taxa fixa de R$ 6,00`;
  const r = pickListItems(p); console.log(r.map(x=>x.name+"|"+x.price));
  expect(r.length).toBe(6);
});
