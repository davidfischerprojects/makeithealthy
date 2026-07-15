export type Sex = "male" | "female";
export type ActivityLevel =
  | "sedentary"
  | "light"
  | "moderate"
  | "active"
  | "very_active";
export type Goal = "lose_fat" | "maintain" | "build_muscle";
export type RecipeMode = "text" | "pantry" | "photo";

export interface Profile {
  user_id: string;
  age: number | null;
  sex: Sex | null;
  weight_kg: number | null;
  height_cm: number | null;
  activity_level: ActivityLevel | null;
  activity_description: string;
  goal: Goal | null;
  dietary_restrictions: string[];
  hard_constraints: string;
  target_calories: number | null;
  target_protein_g: number | null;
  target_carbs_g: number | null;
  target_fat_g: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface Macros {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

export interface RecipeSwap {
  change: string;
  why: string;
  macro_impact: string;
}

export interface Ingredient {
  item: string;
  amount: string;
}

export interface OptimizedRecipe {
  title: string;
  original_macros: Macros;
  optimized_macros: Macros;
  ingredients: Ingredient[];
  steps: string[];
  swaps: RecipeSwap[];
  verdict: string;
  verdict_rating: "great_fit" | "workable" | "poor_fit";
  servings: number;
}

export interface UserPantry {
  user_id: string;
  items: string[];
  updated_at: string;
}

export interface SavedRecipe {
  id: string;
  user_id: string;
  title: string;
  mode: RecipeMode;
  recipe: OptimizedRecipe;
  created_at: string;
}
