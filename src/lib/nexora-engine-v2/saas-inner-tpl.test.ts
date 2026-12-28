import { describe, it, expect } from "vitest";
import { sanitizeSaasTemplates } from "./shell";

describe("telas internas do SaaS desenhadas pela IA", () => {
  it("aceita cabeçalho, formulário e vazio válidos", () => {
    const t = sanitizeSaasTemplates({
      ehead: '<header class="x-h"><h2>{{title}}</h2><small>{{count}}</small><button data-act="new">+ Novo</button></header>',
      eform: '<section class="x-f"><h3>{{title}}</h3>{{fields}}{{error}}<button data-act="save">Salvar</button><button data-act="cancel">Cancelar</button></section>',
      empty: '<div class="x-e"><p>{{text}}</p></div>',
    });
    expect(Object.keys(t).sort()).toEqual(["eform", "ehead", "empty"]);
  });
  it("descarta formulário sem os campos reais ou sem salvar", () => {
    const t = sanitizeSaasTemplates({ eform: '<section>{{title}}<button data-act="save">Salvar</button></section>', ehead: "<div>sem título</div>" });
    expect(t.eform).toBeUndefined();
    expect(t.ehead).toBeUndefined();
  });
});
