import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { MAX_OUTPUT_TOKENS, MODELS } from "@/lib/ai/config";
import { COACH_PERSONA } from "@/lib/ai/prompts";

export type ModelTier = keyof typeof MODELS;

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export class AiError extends Error {
  constructor(public kind: "unavailable" | "malformed") {
    super(kind);
  }
}

// Optional apiKey param is the BYOK seam: per-user keys can be
// passed in later without changing any call sites' structure.
function getClient(apiKey?: string) {
  return new Anthropic({
    apiKey: apiKey ?? process.env.ANTHROPIC_API_KEY ?? "missing-key",
  });
}

// System blocks with prompt caching: the fixed persona is cached,
// the per-request context (profile, task instructions) is not.
function systemBlocks(extraContext: string): Anthropic.TextBlockParam[] {
  return [
    {
      type: "text",
      text: COACH_PERSONA,
      cache_control: { type: "ephemeral" },
    },
    { type: "text", text: extraContext },
  ];
}

async function callModel(params: {
  tier: ModelTier;
  context: string;
  messages: Anthropic.MessageParam[];
  apiKey?: string;
}): Promise<string> {
  const client = getClient(params.apiKey);
  let response: Anthropic.Message;
  try {
    response = await client.messages.create({
      model: MODELS[params.tier],
      max_tokens: MAX_OUTPUT_TOKENS,
      system: systemBlocks(params.context),
      messages: params.messages,
    });
  } catch (err) {
    console.error("Anthropic call failed:", err);
    throw new AiError("unavailable");
  }
  const text = response.content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("");
  if (!text.trim()) throw new AiError("malformed");
  return text;
}

// Plain-text conversational reply.
export async function chatCompletion(params: {
  tier: ModelTier;
  context: string;
  turns: ChatTurn[];
  apiKey?: string;
}): Promise<string> {
  return callModel({
    tier: params.tier,
    context: params.context,
    messages: params.turns.map((t) => ({ role: t.role, content: t.content })),
    apiKey: params.apiKey,
  });
}

function extractJson(text: string): unknown {
  // Models occasionally wrap JSON in fences or prose; salvage the object.
  // Strip markdown code fences first, then scan for the first balanced
  // top-level object so leading/trailing prose (or stray braces) don't
  // corrupt the parsed span.
  const cleaned = text.replace(/```(?:json)?/gi, "");
  const start = cleaned.indexOf("{");
  if (start === -1) throw new AiError("malformed");

  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < cleaned.length; i++) {
    const char = cleaned[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }
    if (char === '"') inString = true;
    else if (char === "{") depth++;
    else if (char === "}") {
      depth--;
      if (depth === 0) {
        try {
          return JSON.parse(cleaned.slice(start, i + 1));
        } catch {
          throw new AiError("malformed");
        }
      }
    }
  }
  throw new AiError("malformed");
}

// Structured JSON reply, validated against a zod schema.
// Retries once silently on malformed output before failing.
export async function structuredCompletion<T>(params: {
  tier: ModelTier;
  context: string;
  turns: ChatTurn[];
  schema: z.ZodType<T>;
  imageBase64?: { data: string; mediaType: string };
  apiKey?: string;
}): Promise<T> {
  const messages: Anthropic.MessageParam[] = params.turns.map((t, i) => {
    if (
      params.imageBase64 &&
      t.role === "user" &&
      i === params.turns.length - 1
    ) {
      return {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: params.imageBase64
                .mediaType as Anthropic.Base64ImageSource["media_type"],
              data: params.imageBase64.data,
            },
          },
          { type: "text", text: t.content },
        ],
      };
    }
    return { role: t.role, content: t.content };
  });

  const attempt = async (): Promise<T> => {
    const text = await callModel({
      tier: params.tier,
      context: params.context,
      messages,
      apiKey: params.apiKey,
    });
    const parsed = params.schema.safeParse(extractJson(text));
    if (!parsed.success) {
      console.error("Schema validation failed:", parsed.error.message);
      throw new AiError("malformed");
    }
    return parsed.data;
  };

  try {
    return await attempt();
  } catch (err) {
    if (err instanceof AiError && err.kind === "malformed") {
      return await attempt(); // one silent retry
    }
    throw err;
  }
}
