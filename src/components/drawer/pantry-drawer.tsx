"use client";

import { useState } from "react";
import { Plus, Sparkles } from "lucide-react";
import { COMMON_STAPLES, HEALTHY_STAPLES } from "@/lib/pantry-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DrawerShell } from "@/components/drawer/drawer-shell";
import { cn } from "@/lib/utils";

export function PantryDrawer({
  initialItems,
  onClose,
  onSaved,
}: {
  initialItems: string[] | null;
  onClose: () => void;
  onSaved: (items: string[]) => void;
}) {
  const knownItems = new Set([
    ...COMMON_STAPLES.flatMap((group) => group.items),
    ...HEALTHY_STAPLES.map(({ item }) => item),
  ]);
  const savedItems = initialItems ?? COMMON_STAPLES.flatMap((group) => group.items);
  const [checked, setChecked] = useState<Set<string>>(() => new Set(savedItems));
  const [extras, setExtras] = useState<string[]>(() =>
    savedItems.filter((item) => !knownItems.has(item))
  );
  const [extraInput, setExtraInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function toggle(item: string) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(item)) next.delete(item);
      else next.add(item);
      return next;
    });
  }

  function addExtra() {
    const value = extraInput.trim();
    if (!value) return;
    setExtras((prev) =>
      prev.some((item) => item.toLocaleLowerCase() === value.toLocaleLowerCase())
        ? prev
        : [...prev, value]
    );
    setChecked((prev) => new Set(prev).add(value));
    setExtraInput("");
  }

  async function savePantry() {
    setSaving(true);
    setError("");
    const items = Array.from(checked);
    try {
      const response = await fetch("/api/pantry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items }),
      });
      const data = (await response.json().catch(() => null)) as
        | { items?: string[]; error?: string }
        | null;
      if (!response.ok || !data?.items) {
        throw new Error(data?.error ?? "Couldn't save your pantry. Try again.");
      }
      onSaved(data.items);
      onClose();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Couldn't save your pantry. Try again."
      );
    } finally {
      setSaving(false);
    }
  }

  function ItemChip({ item }: { item: string }) {
    return (
      <button
        type="button"
        onClick={() => toggle(item)}
        className={cn(
          "rounded-full border px-3 py-1.5 text-xs capitalize transition-colors",
          checked.has(item)
            ? "border-primary bg-primary text-primary-foreground"
            : "border-input bg-card text-muted-foreground"
        )}
      >
        {item}
      </button>
    );
  }

  return (
    <DrawerShell title="What's in your kitchen?" onClose={onClose}>
      <p className="mb-4 text-sm text-muted-foreground">
        Common staples are pre-checked — uncheck what you don&apos;t keep.
        I&apos;ll assume basics like salt and spices.
      </p>

      {COMMON_STAPLES.map((group) => (
        <div key={group.group} className="mb-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {group.group}
          </p>
          <div className="flex flex-wrap gap-2">
            {group.items.map((item) => (
              <ItemChip key={item} item={item} />
            ))}
          </div>
        </div>
      ))}

      {/* Healthy staples worth adopting */}
      <div className="mb-4 rounded-lg border border-primary/30 bg-primary/5 p-3">
        <p className="mb-1 flex items-center gap-1 text-xs font-semibold uppercase tracking-wide text-primary">
          <Sparkles className="h-3.5 w-3.5" /> Worth adopting
        </p>
        <p className="mb-3 text-xs text-muted-foreground">
          Not checked by default — but these staples do heavy lifting for your
          macros.
        </p>
        <div className="space-y-2">
          {HEALTHY_STAPLES.map(({ item, why }) => (
            <div key={item} className="flex items-start gap-2">
              <ItemChip item={item} />
              <p className="pt-1 text-xs text-muted-foreground">{why}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Free-text extras */}
      <div className="mb-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Anything else?
        </p>
        <div className="flex gap-2">
          <Input
            value={extraInput}
            onChange={(e) => setExtraInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addExtra();
              }
            }}
            placeholder="e.g. salmon fillets"
          />
          <Button type="button" variant="outline" size="icon" onClick={addExtra}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        {extras.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {extras.map((item) => (
              <ItemChip key={item} item={item} />
            ))}
          </div>
        )}
      </div>

      {error && <p className="mb-3 text-sm text-destructive">{error}</p>}
      <Button className="w-full" disabled={saving} onClick={savePantry}>
        {saving ? "Saving…" : `Save pantry (${checked.size} items)`}
      </Button>
    </DrawerShell>
  );
}
