import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { chatCompletion, structuredCompletion } from "@/lib/ai/client";
import { RECIPE_JSON_INSTRUCTIONS, profileContext } from "@/lib/ai/prompts";
import { recipeSchema } from "@/lib/ai/schemas";
import { verifyMacros } from "@/lib/ai/nutrition";
import { withAiGuard } from "@/app/api/_lib/handler";

export const maxDuration = 60;

const turnSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().max(8000),
});

const requestSchema = z.object({
  kind: z.enum(["chat", "recipe", "photo_recipe"]),
  turns: z.array(turnSchema).min(1).max(30),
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
  const { kind, turns, parsedRecipe } = body.data;

  return withAiGuard(async ({ profile, pantryItems }) => {
    const baseContext = `${profileContext(profile)}\n\nSAVED PANTRY (background ingredients available at home): ${pantryItems.length ? pantryItems.join(", ") : "none saved"}\nUse these items as available alongside any ingredients the user names in their message. Do not assume other ingredients beyond basic salt, spices, and cooking oil; call out additional groceries needed.`;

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

    }
  });
}
