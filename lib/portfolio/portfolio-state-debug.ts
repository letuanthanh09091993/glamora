import type { PortfolioItem } from "@/lib/auth-types";

/** Debug helper for portfolio draft vs persisted state separation. */
export function logPortfolioState(
  draftUploads: PortfolioItem[],
  portfolioItems: PortfolioItem[],
): void {
  console.log("[PORTFOLIO STATE]");
  console.log("draft count:", draftUploads.length);
  console.log("saved count:", portfolioItems.length);
  console.log(
    "saved ids:",
    portfolioItems.map((i) => i.id),
  );
}
