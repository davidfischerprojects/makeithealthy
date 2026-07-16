"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import type { Macros } from "@/lib/types";
import { Button } from "@/components/ui/button";

// Copy-ready macro block for handoff to MyFitnessPal / Cronometer etc.
export function macroBlockText(
  title: string,
  macros: Macros,
  servings: number
): string {
  return [
    `${title} (MakeItHealthy version, per serving, ${servings} serving${servings === 1 ? "" : "s"})`,
    `Calories: ${macros.calories} kcal`,
    `Protein: ${macros.protein_g} g`,
    `Carbs: ${macros.carbs_g} g`,
    `Fat: ${macros.fat_g} g`,
    `(AI-estimated — approximate)`,
  ].join("\n");
}

export function MacroBlock({
  title,
  macros,
  servings,
}: {
  title: string;
  macros: Macros;
  servings: number;
}) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  async function copy() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(
        macroBlockText(title, macros, servings)
      );
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can fail (denied permission or insecure context).
      setCopyError(true);
    }
  }

  return (
    <div className="rounded-lg border bg-secondary/50 p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          For your tracker
        </p>
        <Button variant="outline" size="sm" onClick={copy}>
          {copied ? (
            <>
              <Check className="h-3 w-3" /> Copied
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" /> Copy
            </>
          )}
        </Button>
      </div>
      {copyError && (
        <p className="mb-2 text-xs text-destructive">
          Couldn&apos;t copy automatically — select the text below to copy it.
        </p>
      )}
      <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-foreground">
        {macroBlockText(title, macros, servings)}
      </pre>
    </div>
  );
}
