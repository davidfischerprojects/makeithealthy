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

// Atomically reserve one AI call BEFORE making it: the DB function checks
// both caps and increments the counters in a single serialized transaction,
// eliminating the read/increment race. Fails open on infra errors (a broken
// counter should not take the whole product down). Refund the slot with
// `refundUsage` if the AI call itself fails.
export async function checkUsage(userId: string): Promise<UsageCheck> {
  const supabase = createServiceClient();
  const date = todayUtc();

  const { data, error } = await supabase.rpc("consume_ai_usage", {
    p_user_id: userId,
    p_date: date,
    p_user_cap: PER_USER_DAILY_CAP,
    p_global_cap: GLOBAL_DAILY_CALL_BUDGET,
    p_global_sentinel: GLOBAL_SENTINEL,
  });

  if (error) {
    console.error("Usage check failed:", error.message);
    return { allowed: true };
  }

  const row = Array.isArray(data) ? data[0] : data;
  if (row && row.allowed === false) {
    return {
      allowed: false,
      message: row.reason === "global" ? GLOBAL_BUDGET_MESSAGE : USER_CAP_MESSAGE,
    };
  }
  return { allowed: true };
}

// Refund a reserved slot when the AI call failed after reservation.
export async function refundUsage(userId: string): Promise<void> {
  const supabase = createServiceClient();
  const { error } = await supabase.rpc("refund_ai_usage", {
    p_user_id: userId,
    p_date: todayUtc(),
    p_global_sentinel: GLOBAL_SENTINEL,
  });
  if (error) console.error("Usage refund failed:", error.message);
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
