"use client";

import type { RefObject } from "react";
import { ArtistServiceCard } from "@/components/profile/artist-service-card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadingState } from "@/components/ui/loading-state";
import { SectionHeader } from "@/components/ui/section-header";
import { useLanguage } from "@/components/providers/language-provider";
import type { PublicArtistServiceDto } from "@/lib/artist-services/artist-service-types";
import { glamora } from "@/lib/ui/design-tokens";

export type ArtistServiceListProps = {
  bookHref: string;
  canBook: boolean;
  isGuest?: boolean;
  services: PublicArtistServiceDto[] | null;
  servicesLoading: boolean;
  loadError?: boolean;
  sectionRef?: RefObject<HTMLElement | null>;
  selectedServiceId?: string | null;
  onSelectService?: (serviceId: string) => void;
};

export function ArtistServiceList({
  bookHref,
  canBook,
  isGuest = false,
  services,
  servicesLoading,
  loadError = false,
  sectionRef,
  selectedServiceId = null,
  onSelectService,
}: ArtistServiceListProps) {
  const { t } = useLanguage();

  return (
    <section
      ref={sectionRef}
      id="artist-profile-services"
      className={`${glamora.cardElevated} ${glamora.cardPadding}`}
    >
      <SectionHeader
        eyebrow={t("profile.servicesEyebrow")}
        title={t("profile.servicesTitle")}
        subtitle={t("profile.servicesSubtitle")}
      />

      <div className="mt-6">
        {servicesLoading ? (
          <LoadingState message={t("common.loading")} />
        ) : !services?.length ? (
          <EmptyState title={t("profile.servicesEmpty")} />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {services.map((service) => (
              <li key={service.id} className="min-h-0">
                <ArtistServiceCard
                  service={service}
                  bookHref={bookHref}
                  canBook={canBook}
                  isGuest={isGuest}
                  selected={selectedServiceId === service.id}
                  onSelect={onSelectService ? () => onSelectService(service.id) : undefined}
                />
              </li>
            ))}
          </ul>
        )}

        {loadError && !services?.length ? (
          <p className="mt-3 text-center text-xs text-gray-500">{t("profile.servicesEmpty")}</p>
        ) : null}
      </div>
    </section>
  );
}
