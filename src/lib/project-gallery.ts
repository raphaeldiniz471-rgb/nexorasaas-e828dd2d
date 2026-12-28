export const PROJECT_GALLERY_COLUMNS = 5;
export const PROJECT_GALLERY_ROWS = 5;
export const PROJECT_GALLERY_PAGE_SIZE = PROJECT_GALLERY_COLUMNS * PROJECT_GALLERY_ROWS;
export const PROJECT_GALLERY_IDLE_MS = 8000;

export function projectGalleryPages<T>(projects: readonly T[]): T[][] {
  const pages: T[][] = [];
  for (let i = 0; i < projects.length; i += PROJECT_GALLERY_PAGE_SIZE) {
    pages.push(projects.slice(i, i + PROJECT_GALLERY_PAGE_SIZE));
  }
  return pages;
}

export function shouldMoveProjectGallery({ idleMs, paused, reducedMotion, hidden, overflow }: {
  idleMs: number; paused: boolean; reducedMotion: boolean; hidden: boolean; overflow: number;
}): boolean {
  return idleMs >= PROJECT_GALLERY_IDLE_MS && !paused && !reducedMotion && !hidden && overflow > 1;
}