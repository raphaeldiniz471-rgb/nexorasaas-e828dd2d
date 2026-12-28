import { expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { readStoredProjectThumbnail } from "./project-thumbnail.server";

function storage(result: { data: { signedUrl: string } | null; error: { message: string } | null }) {
  const createSignedUrl = vi.fn(async () => result);
  const list = vi.fn();
  const db = { storage: { from: vi.fn(() => ({ createSignedUrl, list })) } } as unknown as SupabaseClient<Database>;
  return { db, createSignedUrl, list };
}

it("reads the private version preview with a single storage call and no listing", async () => {
  const { db, createSignedUrl, list } = storage({ data: { signedUrl: "https://example.org/private-preview" }, error: null });
  expect(await readStoredProjectThumbnail(db, "owner", "project", "version")).toBe("https://example.org/private-preview");
  expect(createSignedUrl).toHaveBeenCalledExactlyOnceWith("owner/project-previews/project/version.jpg", 3600);
  expect(list).not.toHaveBeenCalled();
});

it("allows capture only for a missing preview, not temporary storage failures", async () => {
  expect(await readStoredProjectThumbnail(storage({ data: null, error: { message: "Object not found" } }).db, "owner", "project", "version")).toBeNull();
  await expect(readStoredProjectThumbnail(storage({ data: null, error: { message: "Too many requests" } }).db, "owner", "project", "version")).rejects.toThrow("temporariamente");
});