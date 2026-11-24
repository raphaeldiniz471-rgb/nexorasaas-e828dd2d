/** Thumbnail identity is independent of publication and scoped to owner + version. */
export function projectThumbnailPath(ownerId: string, projectId: string, versionId: string): string {
  return `${ownerId}/project-previews/${projectId}/${versionId}.jpg`;
}

export function isProjectPublished(publication: { is_published?: boolean | null; publication_status?: string | null } | null | undefined): boolean {
  return publication?.is_published === true && publication.publication_status === "published";
}

export function needsProjectThumbnail(versionId: string | null, thumbnailUrl: string | null): boolean {
  return Boolean(versionId && !thumbnailUrl);
}