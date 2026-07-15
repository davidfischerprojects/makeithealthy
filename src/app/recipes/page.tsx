import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BookmarkX } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { SavedRecipeCard } from "@/components/recipe/saved-recipe-card";
import type { SavedRecipe } from "@/lib/types";

export default async function RecipesPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/auth/sign-in");

  const { data: recipes } = await supabase
    .from("saved_recipes")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const list = (recipes as SavedRecipe[]) ?? [];

  return (
    <main className="mx-auto max-w-2xl p-4 pb-16">
      <div className="my-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Back to coach
        </Link>
      </div>
      <h1 className="mb-1 text-2xl font-bold">Saved recipes</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        Your keepers. Macros are per serving, AI-estimated.
      </p>

      {list.length === 0 ? (
        <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
          <BookmarkX className="mx-auto mb-2 h-6 w-6" />
          Nothing saved yet. Get a recipe from the coach and hit Save.
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((r) => (
            <SavedRecipeCard key={r.id} saved={r} />
          ))}
        </div>
      )}
    </main>
  );
}
