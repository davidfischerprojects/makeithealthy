"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, ChevronDown, MessageSquareText, Salad, Trash2 } from "lucide-react";
import type { SavedRecipe } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MacroBlock } from "@/components/recipe/macro-block";
import { cn } from "@/lib/utils";

const MODE_ICONS = { text: MessageSquareText, pantry: Salad, photo: Camera };

export function SavedRecipeCard({ saved }: { saved: SavedRecipe }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const recipe = saved.recipe;
  const ModeIcon = MODE_ICONS[saved.mode] ?? MessageSquareText;

  async function remove() {
    setDeleting(true);
    setDeleteError("");
    const supabase = createClient();
    const { error } = await supabase
      .from("saved_recipes")
      .delete()
      .eq("id", saved.id);
    if (!error) {
      router.refresh();
    } else {
      setDeleteError("Couldn't remove this recipe. Try again.");
      setDeleting(false);
    }
  }

  return (
    <Card className="p-4">
      <button
        className="flex w-full items-center justify-between gap-2 text-left"
        onClick={() => setOpen((v) => !v)}
      >
        <div>
          <p className="flex items-center gap-1.5 font-semibold">
            <ModeIcon className="h-4 w-4 text-muted-foreground" />
            {saved.title}
          </p>
          <p className="mt-0.5 font-mono text-xs text-muted-foreground">
            ≈{recipe.optimized_macros.calories} kcal · P
            {recipe.optimized_macros.protein_g} · C
            {recipe.optimized_macros.carbs_g} · F{recipe.optimized_macros.fat_g}{" "}
            / serving
          </p>
        </div>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180"
          )}
        />
      </button>

      {open && (
        <div className="mt-4 space-y-4">
          <div className="rounded-lg border bg-secondary/40 p-3 text-sm leading-relaxed">
            {recipe.verdict}
          </div>

          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Ingredients
            </p>
            <ul className="space-y-1 text-sm">
              {recipe.ingredients.map((ing, i) => (
                <li
                  key={i}
                  className="flex justify-between gap-2 border-b border-dashed pb-1"
                >
                  <span>{ing.item}</span>
                  <span className="shrink-0 font-mono text-xs text-muted-foreground">
                    {ing.amount}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Steps
            </p>
            <ol className="list-decimal space-y-1.5 pl-5 text-sm">
              {recipe.steps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>

          <MacroBlock
            title={recipe.title}
            macros={recipe.optimized_macros}
            servings={recipe.servings}
          />

          <div>
            <Button
              variant="ghost"
              size="sm"
              className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              onClick={remove}
              disabled={deleting}
            >
              <Trash2 className="h-4 w-4" /> {deleting ? "Removing…" : "Remove"}
            </Button>
            {deleteError && (
              <p className="mt-1 text-xs text-destructive">{deleteError}</p>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
