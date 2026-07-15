import type { ActivityLevel, Goal, Sex } from "@/lib/types";

const ACTIVITY_MULTIPLIERS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

const GOAL_CALORIE_ADJUSTMENT: Record<Goal, number> = {
  lose_fat: -500,
  maintain: 0,
  build_muscle: 300,
};

// Protein g per kg bodyweight by goal.
const GOAL_PROTEIN_PER_KG: Record<Goal, number> = {
  lose_fat: 2.0,
  maintain: 1.6,
  build_muscle: 2.0,
};

export interface TargetInputs {
  age: number;
  sex: Sex;
  weight_kg: number;
  height_cm: number;
  activity_level: ActivityLevel;
  goal: Goal;
}

export interface Targets {
  target_calories: number;
  target_protein_g: number;
  target_carbs_g: number;
  target_fat_g: number;
}

// Mifflin-St Jeor BMR -> TDEE -> goal-adjusted calories and macro split.
export function computeTargets(input: TargetInputs): Targets {
  const { age, sex, weight_kg, height_cm, activity_level, goal } = input;

  const bmr =
    10 * weight_kg +
    6.25 * height_cm -
    5 * age +
    (sex === "male" ? 5 : -161);

  const tdee = bmr * ACTIVITY_MULTIPLIERS[activity_level];
  const calories = Math.max(1200, Math.round(tdee + GOAL_CALORIE_ADJUSTMENT[goal]));

  const protein_g = Math.round(weight_kg * GOAL_PROTEIN_PER_KG[goal]);
  const fat_g = Math.round((calories * 0.25) / 9); // 25% of calories from fat
  const carbs_g = Math.max(
    0,
    Math.round((calories - protein_g * 4 - fat_g * 9) / 4)
  );

  return {
    target_calories: calories,
    target_protein_g: protein_g,
    target_carbs_g: carbs_g,
    target_fat_g: fat_g,
  };
}
