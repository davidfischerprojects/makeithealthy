"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { computeTargets } from "@/lib/targets";
import type { ActivityLevel, Goal, Profile, Sex } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

const ACTIVITY_OPTIONS: { value: ActivityLevel; label: string }[] = [
  { value: "sedentary", label: "Sedentary (desk job, little exercise)" },
  { value: "light", label: "Light (1–3 workouts/week)" },
  { value: "moderate", label: "Moderate (3–5 workouts/week)" },
  { value: "active", label: "Active (6–7 workouts/week)" },
  { value: "very_active", label: "Very active (hard training + physical job)" },
];

const GOAL_OPTIONS: { value: Goal; label: string }[] = [
  { value: "lose_fat", label: "Lose fat" },
  { value: "maintain", label: "Maintain" },
  { value: "build_muscle", label: "Build muscle" },
];

const RESTRICTION_OPTIONS = [
  "vegetarian",
  "vegan",
  "halal",
  "kosher",
  "gluten-free",
  "dairy-free",
  "nut allergy",
  "shellfish allergy",
];

export function ProfileForm({
  userId,
  initial,
  submitLabel,
  redirectTo,
}: {
  userId: string;
  initial: Profile | null;
  submitLabel: string;
  redirectTo: string;
}) {
  const router = useRouter();
  const [age, setAge] = useState(initial?.age?.toString() ?? "");
  const [sex, setSex] = useState<Sex | "">(initial?.sex ?? "");
  const [weight, setWeight] = useState(initial?.weight_kg?.toString() ?? "");
  const [height, setHeight] = useState(initial?.height_cm?.toString() ?? "");
  const [activity, setActivity] = useState<ActivityLevel | "">(
    initial?.activity_level ?? ""
  );
  const [goal, setGoal] = useState<Goal | "">(initial?.goal ?? "");
  const [restrictions, setRestrictions] = useState<string[]>(
    initial?.dietary_restrictions ?? []
  );
  const [constraints, setConstraints] = useState(
    initial?.hard_constraints ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const targets = useMemo(() => {
    if (!age || !sex || !weight || !height || !activity || !goal) return null;
    return computeTargets({
      age: Number(age),
      sex,
      weight_kg: Number(weight),
      height_cm: Number(height),
      activity_level: activity,
      goal,
    });
  }, [age, sex, weight, height, activity, goal]);

  function toggleRestriction(r: string) {
    setRestrictions((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
    );
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!targets) return;
    setSaving(true);
    setError("");
    const supabase = createClient();
    const { error: dbError } = await supabase.from("profiles").upsert({
      user_id: userId,
      age: Number(age),
      sex,
      weight_kg: Number(weight),
      height_cm: Number(height),
      activity_level: activity,
      goal,
      dietary_restrictions: restrictions,
      hard_constraints: constraints,
      ...targets,
      updated_at: new Date().toISOString(),
    });
    setSaving(false);
    if (dbError) {
      setError("Couldn't save your profile. Try again.");
      return;
    }
    router.push(redirectTo);
    router.refresh();
  }

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="age">Age</Label>
          <Input
            id="age"
            type="number"
            min={13}
            max={100}
            required
            value={age}
            onChange={(e) => setAge(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Sex</Label>
          <div className="flex gap-2">
            {(["male", "female"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSex(s)}
                className={cn(
                  "h-10 flex-1 rounded-md border text-sm capitalize",
                  sex === s
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-card"
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="weight">Weight (kg)</Label>
          <Input
            id="weight"
            type="number"
            min={30}
            max={300}
            step="0.1"
            required
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="height">Height (cm)</Label>
          <Input
            id="height"
            type="number"
            min={100}
            max={250}
            required
            value={height}
            onChange={(e) => setHeight(e.target.value)}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Activity level</Label>
        <div className="space-y-1.5">
          {ACTIVITY_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setActivity(o.value)}
              className={cn(
                "block w-full rounded-md border px-3 py-2 text-left text-sm",
                activity === o.value
                  ? "border-primary bg-primary/5 font-medium"
                  : "border-input bg-card"
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Goal</Label>
        <div className="flex gap-2">
          {GOAL_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setGoal(o.value)}
              className={cn(
                "h-10 flex-1 rounded-md border text-sm",
                goal === o.value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-card"
              )}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label>Dietary restrictions</Label>
        <div className="flex flex-wrap gap-2">
          {RESTRICTION_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => toggleRestriction(r)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs capitalize",
                restrictions.includes(r)
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-input bg-card"
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="constraints">
          Hard constraints (things I must never suggest)
        </Label>
        <Textarea
          id="constraints"
          placeholder="e.g. no pork, hate mushrooms, max 30 min cooking time"
          value={constraints}
          onChange={(e) => setConstraints(e.target.value)}
        />
      </div>

      {targets && (
        <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-primary">
            Your daily targets
          </p>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div>
              <p className="text-lg font-bold">{targets.target_calories}</p>
              <p className="text-xs text-muted-foreground">kcal</p>
            </div>
            <div>
              <p className="text-lg font-bold">{targets.target_protein_g}g</p>
              <p className="text-xs text-muted-foreground">protein</p>
            </div>
            <div>
              <p className="text-lg font-bold">{targets.target_carbs_g}g</p>
              <p className="text-xs text-muted-foreground">carbs</p>
            </div>
            <div>
              <p className="text-lg font-bold">{targets.target_fat_g}g</p>
              <p className="text-xs text-muted-foreground">fat</p>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Computed with Mifflin-St Jeor. Edit anytime in your profile.
          </p>
        </div>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

      <Button type="submit" className="w-full" disabled={!targets || saving}>
        {saving ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
