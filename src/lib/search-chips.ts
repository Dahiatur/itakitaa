import { findUniversityGroup } from "@/config/universities";
import { buildSearchHref, type SearchFilters } from "@/lib/search";

export type ActiveFilterChip = {
  key: string;
  label: string;
  removeHref: string;
};

/**
 * One removable chip per active filter (not the text query, which lives in the
 * search box). Removing a filter always returns to page 1.
 */
export function activeFilterChips(filters: SearchFilters): ActiveFilterChip[] {
  const base = { ...filters, page: 1 };
  const chips: ActiveFilterChip[] = [];
  if (filters.university) {
    chips.push({
      key: "university",
      label: findUniversityGroup(filters.university)?.label ?? filters.university,
      removeHref: buildSearchHref({ ...base, university: "" }),
    });
  }
  if (filters.minPrice !== null || filters.maxPrice !== null) {
    const label =
      filters.minPrice !== null && filters.maxPrice !== null
        ? `৳${filters.minPrice}–${filters.maxPrice}`
        : filters.minPrice !== null
          ? `From ৳${filters.minPrice}`
          : `Up to ৳${filters.maxPrice}`;
    chips.push({
      key: "price",
      label,
      removeHref: buildSearchHref({ ...base, minPrice: null, maxPrice: null }),
    });
  }
  if (filters.gender) {
    chips.push({
      key: "gender",
      label: filters.gender === "FEMALE" ? "Female tutor" : "Male tutor",
      removeHref: buildSearchHref({ ...base, gender: "" }),
    });
  }
  return chips;
}
