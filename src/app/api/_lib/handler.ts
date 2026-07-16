import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { checkUsage, refundUsage } from "@/lib/usage";
import { AiError } from "@/lib/ai/client";
import type { Profile } from "@/lib/types";

export const FRIENDLY_ERROR =
  "Something went wrong on our end. Give it another try — your streak isn't broken.";

export const MALFORMED_ERROR =
  "I garbled that one. Hit retry and I'll take another pass at it.";

export interface AuthedContext {
  userId: string;
  profile: Profile | null;
  pantryItems: string[];
}

// Auth + usage-cap gate + friendly error normalization for every AI route.
// NEVER leaks raw error details to the client.
export async function withAiGuard(
  handler: (ctx: AuthedContext) => Promise<NextResponse>
): Promise<NextResponse> {
  let reservedUserId: string | null = null;
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Please sign in first." },
        { status: 401 }
      );
    }

    // Atomically reserve a call slot up front (check + increment together).
    const usage = await checkUsage(user.id);
    if (!usage.allowed) {
      return NextResponse.json(
        { error: usage.message, limited: true },
        { status: 429 }
      );
    }
    reservedUserId = user.id;

    const [{ data: profile }, { data: pantry }] = await Promise.all([
      supabase.from("profiles").select("*").eq("user_id", user.id).maybeSingle(),
      supabase
        .from("user_pantries")
        .select("items")
        .eq("user_id", user.id)
        .maybeSingle(),
    ]);

    const response = await handler({
      userId: user.id,
      profile: (profile as Profile) ?? null,
      pantryItems: pantry?.items ?? [],
    });
    return response;
  } catch (err) {
    // The AI call failed after we reserved a slot — refund it so a transient
    // error doesn't cost the user a call against their daily cap.
    if (reservedUserId) {
      await refundUsage(reservedUserId).catch(() => {});
    }
    console.error("AI route error:", err);
    const message =
      err instanceof AiError && err.kind === "malformed"
        ? MALFORMED_ERROR
        : FRIENDLY_ERROR;
    return NextResponse.json({ error: message, retry: true }, { status: 502 });
  }
}
