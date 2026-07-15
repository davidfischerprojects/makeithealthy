import { z } from "zod";

export const macrosSchema = z.object({
  calories: z.number(),
  protein_g: z.number(),
  carbs_g: z.number(),
  fat_g: z.number(),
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

export const pantryIdeasSchema = z.object({
  ideas: z
    .array(
      z.object({
        title: z.string().min(1),
        description: z.string(),
        estimated_macros: macrosSchema,
      })
    )
    .min(1),
});

export const photoParseSchema = z.object({
  is_recipe: z.boolean(),
  title: z.string(),
  ingredients: z.array(z.object({ item: z.string(), amount: z.string() })),
  steps: z.array(z.string()),
  message: z.string(),
});

export type RecipeOutput = z.infer<typeof recipeSchema>;
export type PantryIdeasOutput = z.infer<typeof pantryIdeasSchema>;
export type PhotoParseOutput = z.infer<typeof photoParseSchema>;
