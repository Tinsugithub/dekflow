import { createClient } from "@/lib/supabase/server";
import type { Workspace } from "@/types/database";

/**
 * Returns the authenticated user and their owned workspace (creating a clean
 * starter workspace on first sign-in so agencies hit the dashboard in <90s).
 */
export async function requireAgencyWorkspace() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return { supabase, user: null, workspace: null };
  }

  const { data: existing } = await supabase
    .from("workspaces")
    .select("*")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existing) {
    return { supabase, user, workspace: existing as Workspace };
  }

  // Only auto-provision a workspace if the user is NOT exclusively an external client
  const { data: clientRecord } = await supabase
    .from("clients")
    .select("id")
    .or(`user_id.eq.${user.id},email.ilike.${user.email ?? ""}`)
    .limit(1)
    .maybeSingle();

  if (clientRecord) {
    return { supabase, user, workspace: null };
  }

  const fallbackName =
    (user.user_metadata?.workspace_name as string | undefined) ||
    (user.user_metadata?.full_name as string | undefined)?.split(" ")[0]?.concat(" Studio") ||
    "My Studio";

  const { data: created, error: createError } = await supabase
    .from("workspaces")
    .insert({
      owner_id: user.id,
      name: fallbackName,
      brand_color: "#18181b",
      plan_tier: "free",
    })
    .select("*")
    .single();

  if (createError || !created) {
    return { supabase, user, workspace: null };
  }

  return { supabase, user, workspace: created as Workspace };
}
