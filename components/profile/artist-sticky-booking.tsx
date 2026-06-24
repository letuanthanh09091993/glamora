"use client";

import Link from "next/link";
import { AppButton } from "@/components/ui/app-button";
import { AppCard } from "@/components/ui/app-card";
import { useLanguage } from "@/components/providers/language-provider";
import type { PublicArtistServiceDto } from "@/lib/artist-services/artist-service-types";
import {
  findServiceById,
  formatFromPriceLabel,
  getMinServicePrice,
} from "@/lib/artist-services/artist-service-catalog";
import { buildArtistBookHref, buildArtistBookLoginHref } from "@/lib/booking/booking-intent";
import { formatServicePriceRange } from "@/lib/vnd-format";
import { glamora } from "@/lib/ui/design-tokens";

export type ArtistStickyBookingProps = {
  visible: boolean;
  services: PublicArtistServiceDto[];
  selectedServiceId: string | null;
  bookHref: string;
  canBook: boolean;
  isGuest: boolean;
  /** Desktop inline sticky slot (after services). */
  variant: "mobile-bar" | "desktop-card";
};

export function ArtistStickyBooking({
  visible,
  services,
  selectedServiceId,
  bookHref,
  canBook,
  isGuest,
  variant,
}: ArtistStickyBookingProps) {
  const { t } = useLanguage();

  if (!visible || services.length === 0) return null;
  if (!canBook && !isGuest) return null;

  const selected = findServiceById(services, selectedServiceId);
  const minPrice = getMinServicePrice(services);
  const priceLine = selected
    ? formatServicePriceRange(selected.priceMin, selected.priceMax) ||
      formatFromPriceLabel(minPrice, t)
    : formatFromPriceLabel(minPrice, t);

  const activeServiceId = selected?.id ?? null;
  const targetBookHref = buildArtistBookHref(bookHref, activeServiceId);
  const guestHref = buildArtistBookLoginHref(bookHref, activeServiceId);

  const bookButton =
    canBook && !isGuest ? (
      <Link href={targetBookHref} className="inline-flex w-full sm:w-auto">
        <AppButton size="lg" className="w-full sm:w-auto">
          {t("profile.stickyBookNow")}
        </AppButton>
      </Link>
    ) : isGuest ? (
      <Link href={guestHref} className="inline-flex w-full sm:w-auto">
        <AppButton size="lg" className="w-full sm:w-auto">
          {t("profile.stickyBookNow")}
        </AppButton>
      </Link>
    ) : null;

  if (!bookButton) return null;

  const summary = (
    <div className="min-w-0 flex-1">
      <p className="text-sm font-semibold text-black">{priceLine}</p>
      {selected ? (
        <p className={`mt-0.5 truncate ${glamora.subtitle}`}>{selected.name}</p>
      ) : services.length > 1 ? (
        <p className={`mt-0.5 ${glamora.subtitle}`}>
          {services.length} {t("profile.servicesEyebrow").toLowerCase()}
        </p>
      ) : null}
    </div>
  );

  if (variant === "mobile-bar") {
    return (
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--glamora-border)] bg-white/95 backdrop-blur-md lg:hidden"
        style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        role="region"
        aria-label={t("profile.stickyBookNow")}
      >
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          {summary}
          <div className="shrink-0">{bookButton}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="sticky top-24 z-30 mb-6 hidden lg:block">
      <AppCard variant="elevated" className="shadow-[var(--glamora-shadow-md)]">
        <p className={glamora.eyebrow}>{t("profile.stickySummaryTitle")}</p>
        <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {summary}
          {bookButton}
        </div>
      </AppCard>
    </div>
  );
}
