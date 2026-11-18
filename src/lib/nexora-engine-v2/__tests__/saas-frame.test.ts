import { describe, it, expect } from "vitest";
import { sanitizeSaasFrame } from "../shell";
describe("moldura SaaS da IA", () => {
  it("aceita layout com um {{nav}} e um {{main}}", () => {
    expect(sanitizeSaasFrame('<div class="x-wrap"><header class="x-bar">{{brand}}{{nav}}</header><section class="x-body">{{main}}</section></div>')).toContain("{{main}}");
  });
  it("recusa moldura sem conteúdo ou com menu duplicado", () => {
    expect(sanitizeSaasFrame('<div>{{nav}}</div>')).toBeNull();
    expect(sanitizeSaasFrame('<div>{{nav}}{{nav}}{{main}}</div>')).toBeNull();
  });
  it("remove script", () => {
    expect(sanitizeSaasFrame('<div>{{nav}}<script>alert(1)</script>{{main}}</div>')).not.toContain("script");
  });
});
