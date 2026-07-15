import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const requestSchema = z.object({
  items: z.array(z.string().trim().min(1).max(120)).max(200),
});

function normalizeItems(items: string[]) {
  const unique = new Map<string, string>();
  for (const item of items) {
    const normalized = item.trim();
    unique.set(normalized.toLocaleLowerCase(), normalized);
  }
  return Array.from(unique.values());
}

export async function POST(request: NextRequest) {
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json(
      { error: "Your pantry items need to be valid names." },
      { status: 400 }
    );
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }

  const items = normalizeItems(body.data.items);
  const { error } = await supabase.from("user_pantries").upsert({
    user_id: user.id,
    items,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    return NextResponse.json(
      { error: "Couldn't save your pantry. Try again." },
      { status: 500 }
    );
  }

  return NextResponse.json({ items });
}
