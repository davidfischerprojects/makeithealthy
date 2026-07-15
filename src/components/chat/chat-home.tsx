"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bookmark,
  Camera,
  ChefHat,
  Leaf,
  Loader2,
  RefreshCw,
  Salad,
  SendHorizonal,
  UserRound,
} from "lucide-react";
import type {
  OptimizedRecipe,
  Profile,
  RecipeIdea,
  RecipeMode,
} from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { RecipeCard } from "@/components/recipe/recipe-card";
import { PantryDrawer } from "@/components/drawer/pantry-drawer";
import { PhotoDrawer } from "@/components/drawer/photo-drawer";
import { cn } from "@/lib/utils";

// ---- Message model (chat is ephemeral by design; nothing persisted) ----

interface ParsedPhoto {
  title: string;
  ingredients: { item: string; amount: string }[];
  steps: string[];
}

type Message =
  | { id: number; role: "user"; kind: "text"; text: string }
  | { id: number; role: "assistant"; kind: "text"; text: string }
  | { id: number; role: "assistant"; kind: "error"; text: string; retry?: () => void }
  | { id: number; role: "assistant"; kind: "recipe"; recipe: OptimizedRecipe; mode: RecipeMode }
  | { id: number; role: "assistant"; kind: "ideas"; ideas: RecipeIdea[]; pantry: string[] }
  | { id: number; role: "assistant"; kind: "photo_confirm"; parsed: ParsedPhoto };

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never;
type MessageInput = DistributiveOmit<Message, "id">;

let nextId = 1;
const msgId = () => nextId++;

export function ChatHome({
  userId,
  profile,
}: {
  userId: string;
  profile: Profile | null;
}) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [drawer, setDrawer] = useState<"none" | "pantry" | "photo">("none");
  // After the first recipe, typed messages become follow-up chat unless
  // the user explicitly starts a new recipe.
  const [composerMode, setComposerMode] = useState<"recipe" | "chat">("recipe");
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function push(...msgs: MessageInput[]) {
    setMessages((prev) => [
      ...prev,
      ...msgs.map((m) => ({ ...m, id: msgId() }) as Message),
    ]);
  }

  // Conversational turns for the API: user text + assistant text only.
  function apiTurns(extra?: string): { role: "user" | "assistant"; content: string }[] {
    const turns = messages
      .filter(
        (m): m is Extract<Message, { kind: "text" }> => m.kind === "text"
      )
      .slice(-10)
      .map((m) => ({ role: m.role, content: m.text }));
    if (extra) turns.push({ role: "user" as const, content: extra });
    return turns.length ? turns : [{ role: "user" as const, content: extra ?? "Hi" }];
  }

  async function callApi(
    url: string,
    body: unknown,
    onSuccess: (data: Record<string, unknown>) => void,
    retry: () => void
  ) {
    setLoading(true);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        push({
          role: "assistant",
          kind: "error",
          text:
            data?.error ??
            "Something went wrong on our end. Give it another try.",
          retry: data?.limited ? undefined : retry,
        });
        return;
      }
      onSuccess(data);
    } catch {
      push({
        role: "assistant",
        kind: "error",
        text: "Something went wrong on our end. Give it another try.",
        retry,
      });
    } finally {
      setLoading(false);
    }
  }

  // ---- Flows ----

  function sendText(text: string, forceKind?: "recipe" | "chat") {
    const kind = forceKind ?? composerMode;
    push({ role: "user", kind: "text", text });
    const turns = apiTurns(text);
    const retry = () => sendText(text, kind);
    callApi(
      "/api/chat",
      { kind, turns },
      (data) => {
        if (data.kind === "recipe") {
          push({
            role: "assistant",
            kind: "recipe",
            recipe: data.recipe as OptimizedRecipe,
            mode: "text",
          });
          setComposerMode("chat");
        } else {
          push({ role: "assistant", kind: "text", text: data.reply as string });
        }
      },
      retry
    );
  }

  function submitPantry(items: string[]) {
    setDrawer("none");
    push({
      role: "user",
      kind: "text",
      text: `Here's what I have: ${items.join(", ")}. What can I make?`,
    });
    const retry = () => runPantryIdeas(items);
    runPantryIdeas(items);
    function runPantryIdeas(pantry: string[]) {
      callApi(
        "/api/chat",
        { kind: "pantry_ideas", turns: apiTurns("What can I make?"), pantry },
        (data) => {
          push({
            role: "assistant",
            kind: "ideas",
            ideas: data.ideas as RecipeIdea[],
            pantry,
          });
        },
        retry
      );
    }
  }

  function pickIdea(idea: RecipeIdea, pantry: string[]) {
    push({ role: "user", kind: "text", text: `Build "${idea.title}" for me.` });
    const retry = () => pickIdea(idea, pantry);
    callApi(
      "/api/chat",
      {
        kind: "pantry_recipe",
        turns: apiTurns(`Build "${idea.title}"`),
        pantry,
        pickedIdea: `${idea.title} — ${idea.description}`,
      },
      (data) => {
        push({
          role: "assistant",
          kind: "recipe",
          recipe: data.recipe as OptimizedRecipe,
          mode: "pantry",
        });
        setComposerMode("chat");
      },
      retry
    );
  }

  function submitPhoto(imageBase64: string, mediaType: string) {
    setDrawer("none");
    push({ role: "user", kind: "text", text: "Here's a photo of my recipe." });
    const retry = () => runParse();
    runParse();
    function runParse() {
      callApi(
        "/api/parse-photo",
        { imageBase64, mediaType },
        (data) => {
          if (!data.is_recipe) {
            push({
              role: "assistant",
              kind: "text",
              text:
                (data.message as string) ||
                "I couldn't make out a recipe in that photo. Retake it with better light, or just type the recipe and I'll take it from there.",
            });
            return;
          }
          push({
            role: "assistant",
            kind: "photo_confirm",
            parsed: {
              title: data.title as string,
              ingredients: data.ingredients as ParsedPhoto["ingredients"],
              steps: data.steps as string[],
            },
          });
        },
        retry
      );
    }
  }

  function confirmPhoto(parsed: ParsedPhoto) {
    push({ role: "user", kind: "text", text: "Yes, that's right — optimize it." });
    const recipeText = [
      parsed.title,
      "Ingredients:",
      ...parsed.ingredients.map((i) => `- ${i.item}: ${i.amount}`),
      "Steps:",
      ...parsed.steps.map((s, i) => `${i + 1}. ${s}`),
    ].join("\n");
    const retry = () => confirmPhoto(parsed);
    callApi(
      "/api/chat",
      {
        kind: "photo_recipe",
        turns: apiTurns("Optimize my photographed recipe."),
        parsedRecipe: recipeText,
      },
      (data) => {
        push({
          role: "assistant",
          kind: "recipe",
          recipe: data.recipe as OptimizedRecipe,
          mode: "photo",
        });
        setComposerMode("chat");
      },
      retry
    );
  }

  // ---- Render ----

  const hasTargets = Boolean(profile?.target_calories);

  return (
    <div className="mx-auto flex h-dvh max-w-2xl flex-col">
      {/* Header */}
      <header className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Leaf className="h-4 w-4" />
          </div>
          <span className="font-bold">MakeItHealthy</span>
        </div>
        <nav className="flex items-center gap-1">
          <Link href="/recipes">
            <Button variant="ghost" size="sm">
              <Bookmark className="h-4 w-4" /> Saved
            </Button>
          </Link>
          <Link href="/profile">
            <Button variant="ghost" size="sm">
              <UserRound className="h-4 w-4" /> Profile
            </Button>
          </Link>
        </nav>
      </header>

      {/* Thread */}
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {messages.length === 0 && (
          <div className="mt-8 space-y-4 text-center">
            <ChefHat className="mx-auto h-10 w-10 text-primary" />
            <div>
              <h1 className="text-lg font-bold">Name a dish. Any dish.</h1>
              <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                I&apos;ll give you the honest macros, then rebuild it to fit
                your targets — without wrecking the food. All numbers are
                estimates, not lab results.
              </p>
            </div>
            {!hasTargets && (
              <Link href="/onboarding" className="inline-block">
                <Button variant="outline" size="sm">
                  Set your targets first — it takes 60 seconds
                </Button>
              </Link>
            )}
            <div className="flex flex-wrap justify-center gap-2">
              {["Butter chicken", "Mac and cheese", "Beef lasagna"].map(
                (dish) => (
                  <button
                    key={dish}
                    onClick={() => sendText(dish, "recipe")}
                    className="rounded-full border px-3 py-1.5 text-xs hover:border-primary hover:text-primary"
                  >
                    {dish}
                  </button>
                )
              )}
            </div>
          </div>
        )}

        {messages.map((m) => {
          switch (m.kind) {
            case "text":
              return (
                <div
                  key={m.id}
                  className={cn(
                    "max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                    m.role === "user"
                      ? "ml-auto bg-primary text-primary-foreground"
                      : "bg-secondary"
                  )}
                >
                  {m.text}
                </div>
              );
            case "error":
              return (
                <div
                  key={m.id}
                  className="max-w-[85%] rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-2.5 text-sm"
                >
                  <p>{m.text}</p>
                  {m.retry && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={m.retry}
                      disabled={loading}
                    >
                      <RefreshCw className="h-3 w-3" /> Retry
                    </Button>
                  )}
                </div>
              );
            case "recipe":
              return (
                <RecipeCard
                  key={m.id}
                  recipe={m.recipe}
                  mode={m.mode}
                  userId={userId}
                />
              );
            case "ideas":
              return (
                <div key={m.id} className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    From your kitchen, here&apos;s what&apos;s worth making
                    (estimated macros per serving):
                  </p>
                  {m.ideas.map((idea, i) => (
                    <Card key={i} className="p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold">{idea.title}</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {idea.description}
                          </p>
                          <p className="mt-1.5 font-mono text-xs">
                            ≈{idea.estimated_macros.calories} kcal · P
                            {idea.estimated_macros.protein_g} · C
                            {idea.estimated_macros.carbs_g} · F
                            {idea.estimated_macros.fat_g}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => pickIdea(idea, m.pantry)}
                          disabled={loading}
                        >
                          Build it
                        </Button>
                      </div>
                    </Card>
                  ))}
                </div>
              );
            case "photo_confirm":
              return (
                <Card key={m.id} className="space-y-3 p-4">
                  <p className="text-sm font-semibold">
                    Here&apos;s what I read — did I get it right?
                  </p>
                  <div className="rounded-md border bg-secondary/40 p-3 text-sm">
                    <p className="font-medium">{m.parsed.title}</p>
                    <ul className="mt-2 space-y-0.5 text-xs">
                      {m.parsed.ingredients.map((ing, i) => (
                        <li key={i}>
                          {ing.item} — {ing.amount}
                        </li>
                      ))}
                    </ul>
                    <ol className="mt-2 list-decimal space-y-0.5 pl-4 text-xs">
                      {m.parsed.steps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      className="flex-1"
                      onClick={() => setDrawer("photo")}
                      disabled={loading}
                    >
                      Retake photo
                    </Button>
                    <Button
                      className="flex-1"
                      onClick={() => confirmPhoto(m.parsed)}
                      disabled={loading}
                    >
                      That&apos;s right — optimize it
                    </Button>
                  </div>
                </Card>
              );
          }
        })}

        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Working on it…
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <div className="border-t p-3">
        <div className="mb-2 flex gap-2">
          <button
            onClick={() => setDrawer("pantry")}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs hover:border-primary hover:text-primary"
          >
            <Salad className="h-3.5 w-3.5" /> My pantry
          </button>
          <button
            onClick={() => setDrawer("photo")}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs hover:border-primary hover:text-primary"
          >
            <Camera className="h-3.5 w-3.5" /> Photo of a recipe
          </button>
          {composerMode === "chat" && (
            <button
              onClick={() => setComposerMode("recipe")}
              className="inline-flex items-center gap-1 rounded-full border border-primary px-3 py-1.5 text-xs text-primary"
            >
              <ChefHat className="h-3.5 w-3.5" /> New dish
            </button>
          )}
        </div>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const text = input.trim();
            if (!text || loading) return;
            setInput("");
            sendText(text);
          }}
        >
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder={
              composerMode === "recipe"
                ? "Name a dish — e.g. butter chicken"
                : "Ask a follow-up, or give me your day's context"
            }
            rows={1}
            className="max-h-32 resize-none"
          />
          <Button type="submit" size="icon" disabled={loading || !input.trim()}>
            <SendHorizonal className="h-4 w-4" />
          </Button>
        </form>
      </div>

      {drawer === "pantry" && (
        <PantryDrawer
          onClose={() => setDrawer("none")}
          onSubmit={submitPantry}
        />
      )}
      {drawer === "photo" && (
        <PhotoDrawer onClose={() => setDrawer("none")} onSubmit={submitPhoto} />
      )}
    </div>
  );
}
