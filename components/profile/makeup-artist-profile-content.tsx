"use client";

import { Suspense, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArtistPortfolioSection } from "@/components/profile/artist-portfolio-section";
import { ArtistProfileHero } from "@/components/profile/artist-profile-hero";
import { ArtistServiceList } from "@/components/profile/artist-service-list";
import { ArtistStickyBooking } from "@/components/profile/artist-sticky-booking";
import { useStickyBookingVisibility } from "@/components/profile/use-sticky-booking-visibility";
import { LoadingState } from "@/components/ui/loading-state";
import type { PortfolioItem } from "@/lib/auth-types";
import { useArtistPublicServices } from "@/lib/artist-services/use-artist-public-services";
import { AppRoutes } from "@/lib/app-routes";
import { useLanguage } from "@/components/providers/language-provider";

export type MakeupArtistProfileContentProps = {
  username: string;
  displayName: string;
  avatarUrl?: string;
  location?: string;
  rating?: number;
  reviewCount?: number;
  isVerified: boolean;
  canBook: boolean;
  isGuest: boolean;
  portfolioItems: PortfolioItem[];
};

function MakeupArtistProfileContentInner({
  username,
  displayName,
  avatarUrl,
  location,
  rating,
  reviewCount,
  isVerified,
  canBook,
  isGuest,
  portfolioItems,
}: MakeupArtistProfileContentProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const servicesSectionRef = useRef<HTMLElement>(null);
  const heroBookCtaRef = useRef<HTMLDivElement>(null);

  const bookHref = AppRoutes.bookArtist(username);
  const loginHref = `${AppRoutes.login}?next=${encodeURIComponent(bookHref)}`;
  const selectedServiceId = searchParams.get("serviceId");

  const { services, loading, loadError } = useArtistPublicServices(username);
  const stickyVisible = useStickyBookingVisibility(servicesSectionRef, heroBookCtaRef);

  const showStickyChrome =
    stickyVisible && !loading && (services?.length ?? 0) > 0 && (canBook || isGuest);

  function handleSelectService(serviceId: string) {
    const base = AppRoutes.legacyProfile(username);
    router.replace(`${base}?serviceId=${encodeURIComponent(serviceId)}`, { scroll: false });
  }

  return (
    <>
      <div className={showStickyChrome ? "pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-0" : undefined}>
        <ArtistProfileHero
          displayName={displayName}
          username={username}
          avatarUrl={avatarUrl}
          location={location}
          rating={rating}
          reviewCount={reviewCount}
          isVerified={isVerified}
          canBook={canBook}
          bookHref={bookHref}
          loginHref={loginHref}
          isGuest={isGuest}
          bookCtaRef={heroBookCtaRef}
        />
        <ArtistServiceList
          sectionRef={servicesSectionRef}
          bookHref={bookHref}
          canBook={canBook}
          isGuest={isGuest}
          services={services}
          servicesLoading={loading}
          loadError={loadError}
          selectedServiceId={selectedServiceId}
          onSelectService={handleSelectService}
        />
        <ArtistStickyBooking
          visible={stickyVisible}
          services={services ?? []}
          selectedServiceId={selectedServiceId}
          bookHref={bookHref}
          canBook={canBook}
          isGuest={isGuest}
          variant="desktop-card"
        />
        <ArtistPortfolioSection items={portfolioItems} />
      </div>

      <ArtistStickyBooking
        visible={stickyVisible}
        services={services ?? []}
        selectedServiceId={selectedServiceId}
        bookHref={bookHref}
        canBook={canBook}
        isGuest={isGuest}
        variant="mobile-bar"
      />
    </>
  );
}

export function MakeupArtistProfileContent(props: MakeupArtistProfileContentProps) {
  const { t } = useLanguage();

  return (
    <Suspense fallback={<LoadingState message={t("common.loading")} />}>
      <MakeupArtistProfileContentInner {...props} />
    </Suspense>
  );
}
