import type { BookingServiceType } from "@/lib/booking-types";

export type ArtistServiceSource = "manual" | "service_packages" | "pricing";

/** App-layer catalog row (public + artist dashboard). */
export type ArtistService = {
  id: string;
  artistId: string;
  name: string;
  description?: string;
  durationMinutes: number;
  priceMin: number | null;
  priceMax: number | null;
  isActive: boolean;
  sortOrder: number;
  serviceCategory: BookingServiceType | null;
  source: ArtistServiceSource;
};

/** JSON shape for GET /api/artists/[username]/services */
export type PublicArtistServiceDto = {
  id: string;
  name: string;
  description?: string;
  durationMinutes: number;
  priceMin: number | null;
  priceMax: number | null;
  serviceCategory: BookingServiceType | null;
  sortOrder: number;
};

export type PublicArtistRef = {
  id: string;
  username: string;
  role: string;
  isPublicProfile: boolean;
  artistVerificationStatus: string;
  accountStatus: string;
};
