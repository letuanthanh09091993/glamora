"use client";

import Link from "next/link";
import type { RefObject } from "react";
import { AppButton } from "@/components/ui/app-button";
import { SectionHeader } from "@/components/ui/section-header";
import { useLanguage } from "@/components/providers/language-provider";
import { glamora } from "@/lib/ui/design-tokens";

export type ArtistProfileHeroProps = {
  displayName: string;
  username: string;
  avatarUrl?: string;
  location?: string;
  rating?: number;
  reviewCount?: number;
  isVerified: boolean;
  /** Customer viewing a bookable verified artist */
  canBook: boolean;
  bookHref: string;
  /** Guest CTA when profile is bookable */
  loginHref?: string;
  isGuest?: boolean;
  bookCtaRef?: RefObject<HTMLDivElement | null>;
};

export function ArtistProfileHero({
  displayName,
  username,
  avatarUrl,
  location,
  rating,
  reviewCount,
  isVerified,
  canBook,
  bookHref,
  loginHref,
  isGuest = false,
  bookCtaRef,
}: ArtistProfileHeroProps) {
  const { t } = useLanguage();

  const ratingLine =
    rating != null && rating > 0
      ? `${rating.toFixed(1)} ★${
          reviewCount != null && reviewCount > 0
            ? ` (${reviewCount} ${t("profile.reviewsSuffix")})`
            : ""
        }`
      : t("profile.noReviews");

  const bookAction =
    canBook && !isGuest ? (
      <Link href={bookHref} className="inline-flex w-full sm:w-auto">
        <AppButton size="lg" className="w-full sm:w-auto">
          {t("profile.bookSession")}
        </AppButton>
      </Link>
    ) : isGuest && loginHref ? (
      <Link href={loginHref} className="inline-flex w-full sm:w-auto">
        <AppButton size="lg" className="w-full sm:w-auto">
          {t("profile.loginToConnect")}
        </AppButton>
      </Link>
    ) : null;

  const bookActionSlot = bookAction ? (
    <div ref={bookCtaRef} className="inline-flex w-full sm:w-auto">
      {bookAction}
    </div>
  ) : null;

  return (
    <section className={`${glamora.cardElevated} ${glamora.cardPadding}`}>
      <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
        <div className="shrink-0">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt=""
              className="h-24 w-24 rounded-3xl object-cover ring-1 ring-black/10 sm:h-28 sm:w-28"
            />
          ) : (
            <div
              className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-rose-100 to-pink-50 text-2xl font-semibold text-[var(--glamora-rose)] ring-1 ring-black/10 sm:h-28 sm:w-28"
              aria-hidden
            >
              {displayName.charAt(0).toUpperCase()}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <SectionHeader
            eyebrow={t("profile.publicProfile")}
            title={displayName}
            subtitle={location?.trim() || t("profile.updatingSoon")}
            action={bookActionSlot}
          />

          <div className="mt-4 flex flex-wrap items-center gap-2">
            {isVerified ? (
              <span
                className={`${glamora.chip} bg-[var(--glamora-rose-soft)] text-[var(--glamora-rose)] ring-[var(--glamora-rose)]/20`}
              >
                {t("artistsPage.verifiedBadge")}
              </span>
            ) : null}
            <span
              className={`${glamora.chip} bg-white text-gray-800 ring-[var(--glamora-border)]`}
            >
              {ratingLine}
            </span>
          </div>

          <p className="mt-3 text-xs text-gray-500">@{username}</p>
        </div>
      </div>
    </section>
  );
}
