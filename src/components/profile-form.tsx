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

const KG_PER_POUND = 0.45359237;
const CM_PER_INCH = 2.54;
const MIN_HEIGHT_INCHES = 48;
const MAX_HEIGHT_INCHES = 84;
const HEIGHT_OPTIONS = Array.from(
  { length: MAX_HEIGHT_INCHES - MIN_HEIGHT_INCHES + 1 },
  (_, index) => MIN_HEIGHT_INCHES + index
);

function formatHeight(totalInches: number) {
  return `${Math.floor(totalInches / 12)} ft ${totalInches % 12} in`;
}

function initialWeightPounds(profile: Profile | null) {
  if (!profile?.weight_kg) return "";
  return (profile.weight_kg / KG_PER_POUND).toFixed(1);
}

function initialHeightInches(profile: Profile | null) {
  if (!profile?.height_cm) return "";
  const inches = Math.round(profile.height_cm / CM_PER_INCH);
  return Math.min(MAX_HEIGHT_INCHES, Math.max(MIN_HEIGHT_INCHES, inches)).toString();
}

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
  const [weight, setWeight] = useState(initialWeightPounds(initial));
  const [height, setHeight] = useState(initialHeightInches(initial));
  const [activity, setActivity] = useState<ActivityLevel | "">(
    initial?.activity_level ?? ""
  );
  const [activityDescription, setActivityDescription] = useState(
    initial?.activity_description ?? ""
  );
  const [goal, setGoal] = useState<Goal | "">(initial?.goal ?? "");
  const [restrictions, setRestrictions] = useState<string[]>(
    initial?.dietary_restrictions ?? []
  );
  const [constraints, setConstraints] = useState(
    initial?.hard_constraints ?? ""
  );
  const [saving, setSaving] = useState(false);
  const [saveStage, setSaveStage] = useState<"analyzing" | "saving">("analyzing");
  const [error, setError] = useState("");

  const targets = useMemo(() => {
    if (!age || !sex || !weight || !height || !activity || !goal) return null;
    return computeTargets({
      age: Number(age),
      sex,
      weight_kg: Number(weight) * KG_PER_POUND,
      height_cm: Number(height) * CM_PER_INCH,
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
    if (!age || !sex || !weight || !height || !goal) return;
    if (activityDescription.trim().length < 20) {
      setError(
        "Tell me a little more about your activity (at least 20 characters)."
      );
      return;
    }

    setSaving(true);
    setError("");

    // Only spend an AI call when the description actually changed; otherwise
    // reuse the previously inferred activity level.
    const descriptionUnchanged =
      Boolean(initial?.activity_level) &&
      activityDescription.trim() === (initial?.activity_description ?? "").trim();

    try {
      let inferredActivity: ActivityLevel;
      if (descriptionUnchanged && initial?.activity_level) {
        inferredActivity = initial.activity_level;
      } else {
        setSaveStage("analyzing");
        const response = await fetch("/api/analyze-activity", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activityDescription }),
        });
        const result = (await response.json().catch(() => ({}))) as {
          activity_level?: ActivityLevel;
          error?: string;
        };
        if (!response.ok || !result.activity_level) {
          throw new Error(
            result.error ?? "I couldn't analyze your activity. Try again."
          );
        }
        inferredActivity = result.activity_level;
      }

      const weightKg = Number(weight) * KG_PER_POUND;
      const heightCm = Number(height) * CM_PER_INCH;
      const updatedTargets = computeTargets({
        age: Number(age),
        sex,
        weight_kg: weightKg,
        height_cm: heightCm,
        activity_level: inferredActivity,
        goal,
      });
      setActivity(inferredActivity);
      setSaveStage("saving");

      const supabase = createClient();
      const { error: dbError } = await supabase.from("profiles").upsert({
        user_id: userId,
        age: Number(age),
        sex,
        weight_kg: weightKg,
        height_cm: heightCm,
        activity_level: inferredActivity,
        activity_description: activityDescription.trim(),
        goal,
        dietary_restrictions: restrictions,
        hard_constraints: constraints,
        ...updatedTargets,
        updated_at: new Date().toISOString(),
      });
      if (dbError) {
        throw new Error("Couldn't save your profile. Try again.");
      }

      router.push(redirectTo);
      router.refresh();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Couldn't save your profile. Try again."
      );
    } finally {
      setSaving(false);
    }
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
          <Label htmlFor="weight">Weight (lb)</Label>
          <Input
            id="weight"
            type="number"
            min={66}
            max={661}
            step="0.1"
            required
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="height">Height</Label>
          <select
            id="height"
            required
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="" disabled>
              Select height
            </option>
            {HEIGHT_OPTIONS.map((inches) => (
              <option key={inches} value={inches}>
                {formatHeight(inches)}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="activity-description">Tell me about your activity</Label>
        <Textarea
          id="activity-description"
          required
          minLength={20}
          maxLength={2000}
          placeholder="e.g. I kitesurf for a couple of hours about 4 days a week, and I'm trying to get to the gym more consistently. I work at a desk most days."
          value={activityDescription}
          onChange={(e) => {
            setActivityDescription(e.target.value);
            setActivity("");
          }}
          className="min-h-28"
        />
        <p className="text-xs text-muted-foreground">
          Include sports, workouts, duration, frequency, and how active your work is.
          I&apos;ll use this to estimate your activity level.
        </p>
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

      <Button
        type="submit"
        className="w-full"
        disabled={
          !age ||
          !sex ||
          !weight ||
          !height ||
          activityDescription.trim().length < 20 ||
          !goal ||
          saving
        }
      >
        {saving
          ? saveStage === "analyzing"
            ? "Analyzing activity…"
            : "Saving…"
          : submitLabel}
      </Button>
    </form>
  );
}
