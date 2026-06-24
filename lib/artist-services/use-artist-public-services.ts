"use client";

import { useEffect, useState } from "react";
import type { PublicArtistServiceDto } from "@/lib/artist-services/artist-service-types";

type ServicesResponse = {
  success?: boolean;
  services?: PublicArtistServiceDto[];
};

export function useArtistPublicServices(username: string) {
  const [services, setServices] = useState<PublicArtistServiceDto[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const trimmed = username.trim();
    if (!trimmed) {
      setServices([]);
      return;
    }

    let cancelled = false;
    setServices(null);
    setLoadError(false);

    void (async () => {
      try {
        const res = await fetch(`/api/artists/${encodeURIComponent(trimmed)}/services`);
        const json = (await res.json()) as ServicesResponse;
        if (cancelled) return;
        if (!res.ok || !json.success || !Array.isArray(json.services)) {
          setLoadError(true);
          setServices([]);
          return;
        }
        setServices(json.services);
      } catch {
        if (!cancelled) {
          setLoadError(true);
          setServices([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [username]);

  return {
    services,
    loading: services === null,
    loadError,
  };
}
