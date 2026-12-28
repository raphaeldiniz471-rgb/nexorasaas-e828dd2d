import { describe, expect, it } from "vitest";
import { previewAddress, previewScreens } from "../preview-routes";

describe("route selector uses actual compiled routes", () => {
  it("keeps public/client/owner paths and rejects non-route script ids", () => {
    const html = '<script id="nx-data" type="application/json">' + JSON.stringify({ runtimeScreens: [
      { id: "inicio", label: "Início", path: "/", access: "public" },
      { id: "pacientes", label: "Pacientes", path: "/pacientes", access: "authenticated" },
      { id: "contas", label: "Contas", path: "/contas", access: "authenticated", aud: "owner" },
      { id: "javascript:alert(1)", label: "X", path: "/x" },
    ] }) + '</script>';
    expect(previewScreens(html).map((s) => [s.id, s.path, s.audience])).toEqual([
      ["inicio", "/", "Público"], ["pacientes", "/pacientes", "Cliente"], ["contas", "/contas", "Dono"],
    ]);
  });
  it("never displays a private preview token or creates a fake pathname", () => {
    expect(previewAddress("https://mynexora.org/api/public/preview/id?t=PRIVATE&v=version", "#s-pacientes")).toBe("https://mynexora.org/api/public/preview/id#s-pacientes");
  });
});