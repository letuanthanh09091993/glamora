import type { PublicArtistServiceDto } from "@/lib/artist-services/artist-service-types";
import { formatVndAmount } from "@/lib/vnd-format";

export function getMinServicePrice(services: PublicArtistServiceDto[]): number | null {
  const prices = services
    .map((s) => s.priceMin)
    .filter((p): p is number => p != null && Number.isFinite(p) && p > 0);
  if (!prices.length) return null;
  return Math.min(...prices);
}

export function findServiceById(
  services: PublicArtistServiceDto[],
  serviceId: string | null | undefined,
): PublicArtistServiceDto | null {
  if (!serviceId?.trim()) return null;
  return services.find((s) => s.id === serviceId) ?? null;
}

export function formatFromPriceLabel(
  minPrice: number | null,
  t: (key: string) => string,
): string {
  const formatted = formatVndAmount(minPrice);
  if (!formatted) return t("profile.contactForQuote");
  return t("profile.stickyFromPrice").replace("{price}", formatted);
}
