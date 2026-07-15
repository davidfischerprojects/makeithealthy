import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { structuredCompletion } from "@/lib/ai/client";
import { PHOTO_PARSE_JSON_INSTRUCTIONS } from "@/lib/ai/prompts";
import { photoParseSchema } from "@/lib/ai/schemas";
import { withAiGuard } from "@/app/api/_lib/handler";

export const maxDuration = 60;

const requestSchema = z.object({
  imageBase64: z.string().min(1).max(8_000_000),
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"]),
});

export async function POST(request: NextRequest) {
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json(
      { error: "That image didn't come through. Try uploading it again." },
      { status: 400 }
    );
  }

  return withAiGuard(async () => {
    // PHOTO mode ALWAYS routes to the vision-capable model.
    const parsed = await structuredCompletion({
      tier: "vision",
      context: PHOTO_PARSE_JSON_INSTRUCTIONS,
      turns: [
        {
          role: "user",
          content: "Here is a photo of my recipe. Read it back to me.",
        },
      ],
      schema: photoParseSchema,
      imageBase64: {
        data: body.data.imageBase64,
        mediaType: body.data.mediaType,
      },
    });
    return NextResponse.json({ kind: "photo_parse", ...parsed });
  });
}
