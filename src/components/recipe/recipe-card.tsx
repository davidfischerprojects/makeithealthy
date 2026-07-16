"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  Info,
} from "lucide-react";
import type { Macros, OptimizedRecipe, RecipeMode } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MacroBlock } from "@/components/recipe/macro-block";
import { cn } from "@/lib/utils";

function MacroRow({ label, macros }: { label: string; macros: Macros }) {
  return (
    <div className="grid grid-cols-5 items-center gap-1 text-sm">
      <span className="col-span-1 text-xs text-muted-foreground">{label}</span>
      <span className="text-center font-semibold">{macros.calories}</span>
      <span className="text-center">{macros.protein_g}g</span>
      <span className="text-center">{macros.carbs_g}g</span>
      <span className="text-center">{macros.fat_g}g</span>
    </div>
  );
}

const VERDICT_STYLES = {
  great_fit: {
    icon: CheckCircle2,
    className: "border-primary/40 bg-primary/5 text-foreground",
    label: "Fits your targets",
  },
  workable: {
    icon: Info,
    className: "border-accent/50 bg-accent/5 text-foreground",
    label: "Workable, with trade-offs",
  },
  poor_fit: {
    icon: AlertTriangle,
    className: "border-destructive/40 bg-destructive/5 text-foreground",
    label: "Honest verdict: this one fights you",
  },
} as const;

export function RecipeCard({
  recipe,
  mode,
  userId,
}: {
  recipe: OptimizedRecipe;
  mode: RecipeMode;
  userId: string;
}) {
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const verdict = VERDICT_STYLES[recipe.verdict_rating] ?? VERDICT_STYLES.workable;
  const VerdictIcon = verdict.icon;

  async function save() {
    // Guard against double-submit while the insert is in flight.
    if (saving || saved) return;
    setSaving(true);
    setSaveError("");
    const supabase = createClient();
    const { error } = await supabase.from("saved_recipes").insert({
      user_id: userId,
      title: recipe.title,
      mode,
      recipe,
    });
    if (error) setSaveError("Couldn't save. Try again.");
    else setSaved(true);
    setSaving(false);
  }

  return (
    <Card className="space-y-4 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="font-bold">{recipe.title}</h3>
          <p className="text-xs text-muted-foreground">
            {recipe.servings} serving{recipe.servings === 1 ? "" : "s"} · macros
            per serving · ≈ AI estimates
          </p>
        </div>
        <Button
          variant={saved ? "secondary" : "outline"}
          size="sm"
          onClick={save}
          disabled={saved || saving}
        >
          {saved ? (
            <>
              <BookmarkCheck className="h-4 w-4" /> Saved
            </>
          ) : (
            <>
              <Bookmark className="h-4 w-4" /> {saving ? "Saving…" : "Save"}
            </>
          )}
        </Button>
      </div>
      {saveError && <p className="text-xs text-destructive">{saveError}</p>}

      {/* Original vs optimized */}
      <div className="rounded-lg border p-3">
        <div className="mb-1 grid grid-cols-5 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          <span />
          <span>kcal</span>
          <span>protein</span>
          <span>carbs</span>
          <span>fat</span>
        </div>
        <MacroRow label="Original" macros={recipe.original_macros} />
        <div className="my-1 flex justify-center">
          <ArrowRight className="h-3 w-3 text-muted-foreground" />
        </div>
        <MacroRow label="Yours" macros={recipe.optimized_macros} />
      </div>

      {/* Verdict */}
      <div className={cn("rounded-lg border p-3", verdict.className)}>
        <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold">
          <VerdictIcon className="h-4 w-4" /> {verdict.label}
        </p>
        <p className="text-sm leading-relaxed">{recipe.verdict}</p>
      </div>

      {/* Modular swaps */}
      {recipe.swaps.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            The changes — take what you&apos;ll tolerate
          </p>
          <ul className="space-y-2">
            {recipe.swaps.map((swap, i) => (
              <li key={i} className="rounded-md border p-2.5 text-sm">
                <p className="font-medium">{swap.change}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {swap.why}
                </p>
                <p className="mt-1 inline-block rounded bg-secondary px-1.5 py-0.5 font-mono text-xs">
                  {swap.macro_impact}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Ingredients & steps */}
      <details className="group">
        <summary className="cursor-pointer text-sm font-semibold">
          Full recipe
        </summary>
        <div className="mt-2 space-y-3">
          <ul className="space-y-1 text-sm">
            {recipe.ingredients.map((ing, i) => (
              <li key={i} className="flex justify-between gap-2 border-b border-dashed pb-1">
                <span>{ing.item}</span>
                <span className="shrink-0 font-mono text-xs text-muted-foreground">
                  {ing.amount}
                </span>
              </li>
            ))}
          </ul>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm">
            {recipe.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      </details>

      <MacroBlock
        title={recipe.title}
        macros={recipe.optimized_macros}
        servings={recipe.servings}
      />
    </Card>
  );
}
