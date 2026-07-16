import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ProfileForm } from "@/components/profile-form";
import { SignOutButton } from "@/components/sign-out-button";
import type { Profile } from "@/lib/types";

export default async function ProfilePage() {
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
      <div className="my-4 flex items-center justify-between">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to coach
        </Link>
        <SignOutButton />
      </div>
      <h1 className="mb-1 text-2xl font-bold">Your profile</h1>
      <div className="mb-6 space-y-1 text-sm text-muted-foreground">
        <p>Signed in as {user.email}. Change anything; targets recompute on save.</p>
        <Link href="/auth/set-password" className="font-medium text-primary hover:underline">
          Change password
        </Link>
      </div>
      <ProfileForm
        userId={user.id}
        initial={(profile as Profile) ?? null}
        submitLabel="Save changes"
        redirectTo="/profile"
      />
    </main>
  );
}
