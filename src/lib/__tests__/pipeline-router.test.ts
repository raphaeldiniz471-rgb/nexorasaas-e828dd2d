import { describe, expect, it } from "bun:test";
import { inferPipelineCategory } from "../pipeline-router";

describe("pipeline-router", () => {
  it("infere SaaS", () => {
    expect(inferPipelineCategory("Criar um SaaS de gestão")).toBe("saas");
  });

  it("infere Application", () => {
    expect(inferPipelineCategory("Crie um aplicativo de tarefas")).toBe("application");
  });
});
