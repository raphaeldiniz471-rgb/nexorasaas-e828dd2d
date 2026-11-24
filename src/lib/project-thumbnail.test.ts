import { describe, expect, it } from "vitest";
import { isProjectPublished, needsProjectThumbnail, projectThumbnailPath } from "./project-thumbnail";

describe("project gallery rules", () => {
  it("generates a thumbnail for a draft that has a generated version", () => {
    expect(needsProjectThumbnail("draft-version", null)).toBe(true);
  });
  it("does not invent a picture for a project without generated content", () => {
    expect(needsProjectThumbnail(null, null)).toBe(false);
  });
  it("retains an existing thumbnail without repeating capture", () => {
    expect(needsProjectThumbnail("draft-version", "https://example.org/preview.jpg")).toBe(false);
  });
  it("isolates files by account even for identical project and version ids", () => {
    expect(projectThumbnailPath("owner-a", "project", "version")).toBe("owner-a/project-previews/project/version.jpg");
    expect(projectThumbnailPath("owner-b", "project", "version")).not.toBe(projectThumbnailPath("owner-a", "project", "version"));
  });
  it("refreshes the preview when the generated version changes", () => {
    expect(projectThumbnailPath("owner", "project", "v1")).not.toBe(projectThumbnailPath("owner", "project", "v2"));
  });
  it("does not call an unpublished project live", () => {
    expect(isProjectPublished({ is_published: false, publication_status: "unpublished" })).toBe(false);
    expect(isProjectPublished({ is_published: true, publication_status: "published" })).toBe(true);
  });
});