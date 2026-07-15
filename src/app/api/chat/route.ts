import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { chatCompletion, structuredCompletion } from "@/lib/ai/client";
import {
  PANTRY_IDEAS_JSON_INSTRUCTIONS,
  RECIPE_JSON_INSTRUCTIONS,
  profileContext,
} from "@/lib/ai/prompts";
import { pantryIdeasSchema, recipeSchema } from "@/lib/ai/schemas";
import { verifyMacros } from "@/lib/ai/nutrition";
import { withAiGuard } from "@/app/api/_lib/handler";

export const maxDuration = 60;

const turnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(8000),
});

const requestSchema = z.object({
  kind: z.enum(["chat", "recipe", "pantry_ideas", "pantry_recipe", "photo_recipe"]),
  turns: z.array(turnSchema).min(1).max(30),
  // pantry_ideas / pantry_recipe
  pantry: z.array(z.string()).optional(),
  // pantry_recipe: the idea the user picked
  pickedIdea: z.string().optional(),
  // photo_recipe: the confirmed parsed recipe text
  parsedRecipe: z.string().optional(),
});

export async function POST(request: NextRequest) {
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json(
      { error: "That request didn't make sense. Try again." },
      { status: 400 }
    );
  }
  const { kind, turns, pantry, pickedIdea, parsedRecipe } = body.data;

  return withAiGuard(async ({ profile }) => {
    const baseContext = profileContext(profile);

    switch (kind) {
      case "chat": {
        // Follow-ups, recipe-level tweaks, day-level advice (user-supplied
        // context only), onboarding gap questions. Light model.
        const reply = await chatCompletion({
          tier: "light",
          context: `${baseContext}\n\nThis is a conversational exchange. Keep replies short and useful. If the user asks for a full new recipe, tell them to just name the dish and you'll build it properly.`,
          turns,
        });
        return NextResponse.json({ kind: "chat", reply });
      }

      case "recipe":
      case "photo_recipe": {
        const extra =
          kind === "photo_recipe"
            ? `The user photographed this recipe, which they have confirmed reads correctly. First macros ("original_macros") must reflect THIS recipe as written — what they were already eating. Then optimize it.\n\nCONFIRMED RECIPE:\n${parsedRecipe ?? ""}`
            : "The user named a dish. original_macros = the typical version of that dish.";
        const recipe = await structuredCompletion({
          tier: "heavy",
          context: `${baseContext}\n\n${extra}\n\n${RECIPE_JSON_INSTRUCTIONS}`,
          turns,
          schema: recipeSchema,
        });
        // Nutrition verification seam: pass-through in P0, USDA later.
        const optimized = await verifyMacros(
          recipe.optimized_macros,
          recipe.ingredients
        );
        return NextResponse.json({
          kind: "recipe",
          recipe: { ...recipe, optimized_macros: optimized },
        });
      }

      case "pantry_ideas": {
        const ideas = await structuredCompletion({
          tier: "light",
          context: `${baseContext}\n\nUSER'S PANTRY: ${(pantry ?? []).join(", ")}\n\n${PANTRY_IDEAS_JSON_INSTRUCTIONS}`,
          turns,
          schema: pantryIdeasSchema,
        });
        return NextResponse.json({ kind: "pantry_ideas", ...ideas });
      }

      case "pantry_recipe": {
        const recipe = await structuredCompletion({
          tier: "heavy",
          context: `${baseContext}\n\nUSER'S PANTRY: ${(pantry ?? []).join(", ")}\n\nThe user picked this idea: "${pickedIdea ?? ""}". Build the full recipe using their pantry (plus assumed common staples). original_macros = a typical, non-optimized take on this dish.\n\n${RECIPE_JSON_INSTRUCTIONS}`,
          turns,
          schema: recipeSchema,
        });
        const optimized = await verifyMacros(
          recipe.optimized_macros,
          recipe.ingredients
        );
        return NextResponse.json({
          kind: "recipe",
          recipe: { ...recipe, optimized_macros: optimized },
        });
      }
    }
  });
}
