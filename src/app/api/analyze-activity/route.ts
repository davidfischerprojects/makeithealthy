import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAiGuard } from "@/app/api/_lib/handler";
import { structuredCompletion } from "@/lib/ai/client";
import { ACTIVITY_ANALYSIS_JSON_INSTRUCTIONS } from "@/lib/ai/prompts";
import { activityAnalysisSchema } from "@/lib/ai/schemas";

export const maxDuration = 30;

const requestSchema = z.object({
  activityDescription: z.string().trim().min(20).max(2000),
});

export async function POST(request: NextRequest) {
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json(
      { error: "Tell me a little more about your usual activity." },
      { status: 400 }
    );
  }

  return withAiGuard(async () => {
    const analysis = await structuredCompletion({
      tier: "light",
      context: ACTIVITY_ANALYSIS_JSON_INSTRUCTIONS,
      turns: [
        {
          role: "user",
          content: body.data.activityDescription,
        },
      ],
      schema: activityAnalysisSchema,
    });

    return NextResponse.json(analysis);
  });
}
