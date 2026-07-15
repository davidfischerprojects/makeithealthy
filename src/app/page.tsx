import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ChatHome } from "@/components/chat/chat-home";
import type { Profile } from "@/lib/types";

export default async function HomePage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");

  const [{ data: profile }, { data: pantry }] = await Promise.all([
    supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
    supabase
      .from("user_pantries")
      .select("items")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  return (
    <ChatHome
      userId={user.id}
      profile={(profile as Profile) ?? null}
      pantryItems={pantry?.items ?? null}
    />
  );
}
