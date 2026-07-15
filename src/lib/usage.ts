import { createServiceClient } from "@/lib/supabase/server";
import {
  GLOBAL_BUDGET_MESSAGE,
  GLOBAL_DAILY_CALL_BUDGET,
  PER_USER_DAILY_CAP,
  USER_CAP_MESSAGE,
} from "@/lib/ai/config";

// Sentinel row that tracks total calls across all users.
const GLOBAL_SENTINEL = "00000000-0000-0000-0000-000000000000";

function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

export interface UsageCheck {
  allowed: boolean;
  message?: string;
}

// Check caps BEFORE making an AI call. Fails open on infra errors
// (a broken counter should not take the whole product down).
export async function checkUsage(userId: string): Promise<UsageCheck> {
  const supabase = createServiceClient();
  const date = todayUtc();

  const { data, error } = await supabase
    .from("ai_usage")
    .select("user_id, call_count")
    .eq("usage_date", date)
    .in("user_id", [userId, GLOBAL_SENTINEL]);

  if (error) {
    console.error("Usage check failed:", error.message);
    return { allowed: true };
  }

  const userCount =
    data?.find((r) => r.user_id === userId)?.call_count ?? 0;
  const globalCount =
    data?.find((r) => r.user_id === GLOBAL_SENTINEL)?.call_count ?? 0;

  if (globalCount >= GLOBAL_DAILY_CALL_BUDGET) {
    return { allowed: false, message: GLOBAL_BUDGET_MESSAGE };
  }
  if (userCount >= PER_USER_DAILY_CAP) {
    return { allowed: false, message: USER_CAP_MESSAGE };
  }
  return { allowed: true };
}

// Record one AI generation (user counter + global counter).
export async function recordUsage(userId: string): Promise<void> {
  const supabase = createServiceClient();
  const date = todayUtc();
  const results = await Promise.all([
    supabase.rpc("increment_ai_usage", { p_user_id: userId, p_date: date }),
    supabase.rpc("increment_ai_usage", {
      p_user_id: GLOBAL_SENTINEL,
      p_date: date,
    }),
  ]);
  for (const r of results) {
    if (r.error) console.error("Usage increment failed:", r.error.message);
  }
}

export async function remainingToday(userId: string): Promise<number> {
  const supabase = createServiceClient();
  const { data } = await supabase
    .from("ai_usage")
    .select("call_count")
    .eq("usage_date", todayUtc())
    .eq("user_id", userId)
    .maybeSingle();
  return Math.max(0, PER_USER_DAILY_CAP - (data?.call_count ?? 0));
}
