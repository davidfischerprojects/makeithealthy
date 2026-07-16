import { z } from "zod";

const macroValue = z.number().finite().nonnegative();

export const macrosSchema = z.object({
  calories: macroValue,
  protein_g: macroValue,
  carbs_g: macroValue,
  fat_g: macroValue,
});

export const recipeSchema = z.object({
  title: z.string().min(1),
  servings: z.number().int().positive(),
  original_macros: macrosSchema,
  optimized_macros: macrosSchema,
  ingredients: z
    .array(z.object({ item: z.string(), amount: z.string() }))
    .min(1),
  steps: z.array(z.string()).min(1),
  swaps: z.array(
    z.object({
      change: z.string(),
      why: z.string(),
      macro_impact: z.string(),
    })
  ),
  verdict: z.string().min(1),
  verdict_rating: z.enum(["great_fit", "workable", "poor_fit"]),
});

export const activityAnalysisSchema = z.object({
  activity_level: z.enum([
    "sedentary",
    "light",
    "moderate",
    "active",
    "very_active",
  ]),
});

export const photoParseSchema = z.object({
  is_recipe: z.boolean(),
  title: z.string(),
  ingredients: z.array(z.object({ item: z.string(), amount: z.string() })),
  steps: z.array(z.string()),
  message: z.string(),
});

export type ActivityAnalysisOutput = z.infer<typeof activityAnalysisSchema>;
export type RecipeOutput = z.infer<typeof recipeSchema>;
export type PhotoParseOutput = z.infer<typeof photoParseSchema>;
