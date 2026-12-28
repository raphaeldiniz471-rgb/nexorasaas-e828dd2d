import { createServerFn } from "@tanstack/react-start";
import { requireVerifiedAuth } from "@/lib/verified-auth.middleware";

export const getMyCalendarFeed = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    const { data: existing } = await supabase.from("calendar_feeds").select("token").eq("user_id", userId).maybeSingle();
    if (existing?.token) return { token: existing.token };
    const { data, error } = await supabase.from("calendar_feeds").insert({ user_id: userId }).select("token").single();
    if (error) throw error;
    return { token: data.token };
  });

export const rotateMyCalendarFeed = createServerFn({ method: "POST" })
  .middleware([requireVerifiedAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;
    await supabase.from("calendar_feeds").delete().eq("user_id", userId);
    const { data, error } = await supabase.from("calendar_feeds").insert({ user_id: userId }).select("token").single();
    if (error) throw error;
    return { token: data.token };
  });
