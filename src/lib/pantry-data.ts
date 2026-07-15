// Common staples: PRE-CHECKED in the pantry drawer (user unchecks
// what they don't keep). Grouped for scanability.
export const COMMON_STAPLES: { group: string; items: string[] }[] = [
  {
    group: "Proteins",
    items: ["eggs", "chicken breast", "canned tuna", "ground beef"],
  },
  {
    group: "Carbs & grains",
    items: ["rice", "pasta", "bread", "potatoes", "oats"],
  },
  {
    group: "Produce & dairy",
    items: ["onions", "garlic", "tomatoes", "frozen vegetables", "milk", "butter", "cheese"],
  },
  {
    group: "Pantry basics",
    items: ["olive oil", "flour", "canned beans", "canned tomatoes", "soy sauce"],
  },
];

// Healthy staples worth adopting: highlighted separately, each with
// a one-line "why". Unchecked by default.
export const HEALTHY_STAPLES: { item: string; why: string }[] = [
  {
    item: "Greek yogurt (0–2%)",
    why: "Swaps for cream, mayo and sour cream at a fraction of the fat, with real protein.",
  },
  {
    item: "Cottage cheese",
    why: "Cheap, absurdly high protein, blends invisibly into sauces and bakes.",
  },
  {
    item: "Lentils",
    why: "Protein plus fiber that stretches meat dishes and keeps you full.",
  },
  {
    item: "Whey protein powder",
    why: "The easiest 25g of protein you'll ever add to oats or yogurt.",
  },
  {
    item: "Frozen shrimp",
    why: "Near-pure protein that cooks in 5 minutes from frozen.",
  },
  {
    item: "Chicken thighs (skinless)",
    why: "More flavor than breast, still lean enough for most targets.",
  },
  {
    item: "Light soy sauce + spices",
    why: "Flavor from salt and aromatics costs zero macros — sauces are where calories hide.",
  },
];
