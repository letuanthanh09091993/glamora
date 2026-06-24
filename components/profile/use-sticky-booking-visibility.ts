"use client";

import { useEffect, useState, type RefObject } from "react";

/**
 * Show sticky booking UI when the user has scrolled past services
 * and the hero primary CTA is no longer visible.
 */
export function useStickyBookingVisibility(
  servicesSectionRef: RefObject<HTMLElement | null>,
  heroBookCtaRef: RefObject<HTMLElement | null>,
): boolean {
  const [pastServices, setPastServices] = useState(false);
  const [heroCtaVisible, setHeroCtaVisible] = useState(true);

  useEffect(() => {
    const servicesEl = servicesSectionRef.current;
    if (!servicesEl) return;

    const onServicesScroll = () => {
      const rect = servicesEl.getBoundingClientRect();
      setPastServices(rect.bottom <= 0);
    };

    onServicesScroll();
    window.addEventListener("scroll", onServicesScroll, { passive: true });
    window.addEventListener("resize", onServicesScroll);

    const servicesObs = new IntersectionObserver(() => onServicesScroll(), {
      threshold: [0, 0.01, 1],
    });
    servicesObs.observe(servicesEl);

    return () => {
      window.removeEventListener("scroll", onServicesScroll);
      window.removeEventListener("resize", onServicesScroll);
      servicesObs.disconnect();
    };
  }, [servicesSectionRef]);

  useEffect(() => {
    const heroCtaEl = heroBookCtaRef.current;
    if (!heroCtaEl) {
      setHeroCtaVisible(false);
      return;
    }

    const heroObs = new IntersectionObserver(
      ([entry]) => setHeroCtaVisible(entry.isIntersecting),
      { threshold: 0.15 },
    );
    heroObs.observe(heroCtaEl);

    return () => heroObs.disconnect();
  }, [heroBookCtaRef]);

  return pastServices && !heroCtaVisible;
}
