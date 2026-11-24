import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { projectThumbnailPath } from "./project-thumbnail";

export async function readStoredProjectThumbnail(db: SupabaseClient<Database>, ownerId: string, projectId: string, versionId: string): Promise<string | null> {
  const bucket = db.storage.from("site-media");
  // Signing checks existence; listing the same folder first doubles storage traffic.
  const { data, error } = await bucket.createSignedUrl(projectThumbnailPath(ownerId, projectId, versionId), 3600);
  if (error) {
    if (/not found|does not exist|object not found/i.test(error.message)) return null;
    throw new Error("Prévia temporariamente indisponível.");
  }
  return data?.signedUrl ?? null;
}