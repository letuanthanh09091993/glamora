"use client";

import Link from "next/link";
import { AppButton } from "@/components/ui/app-button";
import { AppCard } from "@/components/ui/app-card";
import { useLanguage } from "@/components/providers/language-provider";
import type { PublicArtistServiceDto } from "@/lib/artist-services/artist-service-types";
import { buildArtistBookHref, buildArtistBookLoginHref } from "@/lib/booking/booking-intent";
import { glamora } from "@/lib/ui/design-tokens";
import { formatServicePriceRange } from "@/lib/vnd-format";

export type ArtistServiceCardProps = {
  service: PublicArtistServiceDto;
  bookHref: string;
  canBook: boolean;
  isGuest?: boolean;
  selected?: boolean;
  onSelect?: () => void;
};

function formatDurationLabel(minutes: number, t: (key: string) => string): string {
  if (minutes >= 60) {
    const hours = minutes / 60;
    const hoursLabel = hours % 1 === 0 ? String(hours) : hours.toFixed(1);
    return t("profile.servicesDurationHours").replace("{hours}", hoursLabel);
  }
  return t("profile.servicesDurationMinutes").replace("{minutes}", String(minutes));
}

export function ArtistServiceCard({
  service,
  bookHref,
  canBook,
  isGuest = false,
  selected = false,
  onSelect,
}: ArtistServiceCardProps) {
  const { t } = useLanguage();

  const priceDisplay = formatServicePriceRange(service.priceMin, service.priceMax);
  const durationLabel = formatDurationLabel(service.durationMinutes, t);
  const serviceBookHref = buildArtistBookHref(bookHref, service.id);
  const guestLoginHref = buildArtistBookLoginHref(bookHref, service.id);

  const bookCta =
    canBook && !isGuest ? (
      <Link href={serviceBookHref} className="inline-flex w-full sm:w-auto">
        <AppButton size="md" className="w-full sm:w-auto">
          {t("profile.bookThisService")}
        </AppButton>
      </Link>
    ) : isGuest ? (
      <Link href={guestLoginHref} className="inline-flex w-full sm:w-auto">
        <AppButton size="md" className="w-full sm:w-auto">
          {t("profile.bookThisService")}
        </AppButton>
      </Link>
    ) : null;

  return (
    <AppCard
      variant="default"
      className={`flex h-full flex-col transition ${
        selected ? "ring-2 ring-[var(--glamora-rose)] ring-offset-2" : ""
      }`}
    >
      <button
        type="button"
        onClick={onSelect}
        disabled={!onSelect}
        className={`flex flex-1 flex-col text-left ${
          onSelect ? "cursor-pointer" : "cursor-default"
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 flex-1">
            <h3 className={glamora.titleMd}>{service.name}</h3>
            <p className="mt-1 text-lg font-semibold text-[var(--glamora-rose)]">
              {priceDisplay || t("profile.contactForQuote")}
            </p>
            <p className={`mt-1 ${glamora.subtitle}`}>{durationLabel}</p>
          </div>
        </div>

        {service.description?.trim() ? (
          <p className={`mt-4 ${glamora.subtitle}`}>{service.description.trim()}</p>
        ) : null}
      </button>

      {bookCta ? <div className="mt-4 shrink-0">{bookCta}</div> : null}
    </AppCard>
  );
}
