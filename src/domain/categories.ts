import type { Category } from "../types";

export const CATEGORIES: Category[] = [
  "Gaming",
  "Beauty",
  "Finance",
  "Comedy",
  "Fitness",
  "Lifestyle",
  "Music",
  "Tech",
];

export function isCategory(value: string | null): value is Category {
  return value !== null && (CATEGORIES as string[]).includes(value);
}
