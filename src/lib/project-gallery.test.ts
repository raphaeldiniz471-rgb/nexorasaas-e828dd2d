import { describe, expect, it } from "vitest";
import { projectGalleryPages, PROJECT_GALLERY_COLUMNS, PROJECT_GALLERY_ROWS, shouldMoveProjectGallery } from "./project-gallery";

describe("project conveyor", () => {
  it("groups projects into five columns and five rows", () => {
    expect(PROJECT_GALLERY_COLUMNS).toBe(5);
    expect(PROJECT_GALLERY_ROWS).toBe(5);
    const projects = Array.from({ length: 53 }, (_, i) => i);
    const pages = projectGalleryPages(projects);
    expect(pages.map((page) => page.length)).toEqual([25, 25, 3]);
    expect(pages.flat()).toEqual(projects);
  });
  it("waits for inactivity before moving", () => {
    const state = { paused: false, reducedMotion: false, hidden: false, overflow: 100 };
    expect(shouldMoveProjectGallery({ ...state, idleMs: 7999 })).toBe(false);
    expect(shouldMoveProjectGallery({ ...state, idleMs: 8000 })).toBe(true);
  });
  it("stops for pause, motion preference, hidden tab or no more projects", () => {
    const state = { idleMs: 10_000, paused: false, reducedMotion: false, hidden: false, overflow: 100 };
    expect(shouldMoveProjectGallery({ ...state, paused: true })).toBe(false);
    expect(shouldMoveProjectGallery({ ...state, reducedMotion: true })).toBe(false);
    expect(shouldMoveProjectGallery({ ...state, hidden: true })).toBe(false);
    expect(shouldMoveProjectGallery({ ...state, overflow: 0 })).toBe(false);
  });
});