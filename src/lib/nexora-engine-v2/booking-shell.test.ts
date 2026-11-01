import { expect, test } from "vitest";
import { sanitizeBookingTemplates, applyBookingShell } from "./shell";
import { nativeBookingSpec, renderBookingApp } from "./booking";

const P = `Crie um app chamado "Obsidian Tattoo Atelier" para agendamento, vermelho rubi.\nServiços:\n- Flash Tattoo - R$ 350 (60 min)\n- Projeto Autoral - R$ 600 (120 min)\nTatuadores: Lia (realismo), Caio (fineline)`;

test("remove script, eventos e ações fora do contrato", () => {
  const t = sanitizeBookingTemplates({ service: `<article class="x-c" onclick="x()"><script>alert(1)</script><h3>{{name}}</h3><b>{{price}}</b>{{evil}}<button data-act="hack">Ver</button></article>` });
  expect(t.service).not.toMatch(/script|onclick|evil|hack/);
  expect(t.service).toContain('data-act="book"');
});

test("tela sem marcador obrigatório volta ao molde nativo", () => {
  expect(sanitizeBookingTemplates({ hero: `<div>sem nome</div>`, staff: `<div>{{role}}</div>` })).toEqual({});
});

test("app recebe as telas da IA", () => {
  const html = renderBookingApp(nativeBookingSpec(P), { prompt: P });
  const r = applyBookingShell(html, { css: null, hero: `<div class="x-h"><h1>{{brand}}</h1><button data-act="book">Reservar</button></div>`, service: `<article class="x-s"><h3>{{name}}</h3><b>{{price}}</b><button data-act="book">Quero</button></article>`, staff: `<div class="x-p">{{initials}} {{name}}</div>` }, []);
  expect(r.tpl).toBe(3);
  expect(r.html).toContain('id="bk-tpl"');
});
