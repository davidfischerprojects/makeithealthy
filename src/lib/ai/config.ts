// ============================================================
// SINGLE SOURCE OF TRUTH for model routing and cost controls.
// Change values here; nothing else needs to be touched.
// ============================================================

export const MODELS = {
  // Cheapest capable model: parsing, follow-ups, pantry ideas.
  light: process.env.ANTHROPIC_LIGHT_MODEL || "claude-haiku-4-5",
  // Stronger model: main recipe reasoning and optimization.
  heavy: process.env.ANTHROPIC_HEAVY_MODEL || "claude-sonnet-4-5",
  // Vision-capable model: PHOTO mode always routes here.
  vision: process.env.ANTHROPIC_VISION_MODEL || "claude-sonnet-4-5",
} as const;

// ---- Cost controls (starting values) ----

// Per signed-in user, per day.
export const PER_USER_DAILY_CAP = 10;

// Global kill-switch, expressed as a total daily CALL COUNT
// (a deliberate proxy for the ~$2.00/day AI budget: at a blended
// ~$0.01–0.02 per call, 150 calls/day stays safely under $2).
export const GLOBAL_DAILY_CALL_BUDGET = 150;

// Max tokens per response.
export const MAX_OUTPUT_TOKENS = 4096;

// Friendly limit messages (the coach's voice, but kind about it).
export const USER_CAP_MESSAGE =
  "You've hit your 10 recipes for today. Good discipline is knowing when to stop — come back tomorrow and we'll keep going.";

export const GLOBAL_BUDGET_MESSAGE =
  "The kitchen's closed for today — we've hit our daily budget keeping this free. Everything resets tomorrow. Your profile and saved recipes are safe.";
