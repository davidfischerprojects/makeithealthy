import type { Macros } from "@/lib/types";

// ============================================================
// Nutrition verification seam.
//
// P0: macros are AI-estimated and passed through unchanged.
// LATER: plug a USDA FoodData Central lookup into `verifyMacros`
// (match ingredients -> FDC IDs -> per-100g values -> recompute)
// without touching the AI call sites, which all route through here.
// ============================================================

export interface VerifiedMacros extends Macros {
  source: "ai_estimate" | "usda_verified";
}

export async function verifyMacros(
  estimated: Macros,
  // Ingredients are accepted now so USDA lookup can use them later
  // without changing any call sites.
  ingredients?: { item: string; amount: string }[]
): Promise<VerifiedMacros> {
  void ingredients;
  // P0: no external lookup. Return the AI estimate, labeled as such.
  return { ...estimated, source: "ai_estimate" };
}
