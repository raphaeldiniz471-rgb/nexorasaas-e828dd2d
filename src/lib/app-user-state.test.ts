import { describe, expect, it } from "vitest";
import { userStateRequest } from "./app-user-state";
import { signToken, verifyToken } from "./app-auth";

const p = "00000000-0000-4000-8000-000000000001";
const input = { p, a: "write", key: "nx-ex-supino", value: { s: "4", r: "12", c: "32" }, mutation: "00000000-0000-4000-8000-000000000002" };
describe("personal state boundaries", () => {
  it("accepts concrete exercise load and series", () => expect(userStateRequest.parse(input).value).toEqual({ s: "4", r: "12", c: "32" }));
  it("rejects caller supplied ownership", () => expect(userStateRequest.safeParse({ ...input, end_user_id: p }).success).toBe(false));
  it("does not accept payments or role state", () => { for (const key of ["orders", "role", "edu_question_keys"]) expect(userStateRequest.safeParse({ ...input, key }).success).toBe(false); });
  it("requires a mutation id for idempotent retries", () => expect(userStateRequest.safeParse({ ...input, mutation: undefined }).success).toBe(false));
  it("rejects forged end-user sessions", async () => { const token = await signToken({ p, u: p, k: "s" }, "test-secret", 60); expect(await verifyToken(token, "another-secret")).toBeNull(); });
});