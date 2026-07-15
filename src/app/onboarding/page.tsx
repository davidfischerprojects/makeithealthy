import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/profile-form";
import type { Profile } from "@/lib/types";

export default async function OnboardingPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  return (
    <main className="mx-auto max-w-md p-4 pb-16">
      <div className="my-6">
        <h1 className="text-2xl font-bold">Let&apos;s get the numbers right</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          One honest form. From this I&apos;ll compute your calorie and macro
          targets, and every recipe gets tuned to them.
        </p>
      </div>
      <ProfileForm
        userId={user.id}
        initial={(profile as Profile) ?? null}
        submitLabel="Set my targets"
        redirectTo="/"
      />
    </main>
  );
}
