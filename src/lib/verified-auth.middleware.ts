import { createMiddleware } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

export const requireVerifiedAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY;
  const authHeader = getRequest()?.headers.get("authorization");
  
  if (!url || !key) {
    throw new Response("Internal Server Error: Supabase config missing", { status: 500 });
  }

  if (!authHeader?.startsWith("Bearer ")) {
    throw new Response("Unauthorized: Missing Bearer token", { status: 401 });
  }
  
  const token = authHeader.slice(7);
  const supabase = createClient<Database>(url, key, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
  });
  
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new Response("Unauthorized: Invalid token", { status: 401 });
  
  return next({
    context: {
      supabase,
      userId: data.user.id,
      claims: { ...data.user.app_metadata, ...data.user.user_metadata, sub: data.user.id, email: data.user.email },
    },
  });
});
