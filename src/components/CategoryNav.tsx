import type { Category } from "../types";
import { CATEGORIES } from "../domain/categories";

interface CategoryNavProps {
  active: Category | "All";
  onChange: (category: Category | "All") => void;
}

/** Filter chips (not navigation): they change what the list below shows. */
export function CategoryNav({ active, onChange }: CategoryNavProps) {
  const options: (Category | "All")[] = ["All", ...CATEGORIES];
  return (
    <div className="filters" role="group" aria-label="Filter by category">
      {options.map((c) => (
        <button
          key={c}
          type="button"
          className={`chip${active === c ? " is-active" : ""}`}
          aria-pressed={active === c}
          onClick={() => onChange(c)}
        >
          {c}
        </button>
      ))}
    </div>
  );
}
