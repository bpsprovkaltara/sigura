/** Hasil quick-jump command palette Header. */
export interface SearchResult {
  type: "project" | "form";
  label: string;
  sublabel: string;
  href: string;
}
