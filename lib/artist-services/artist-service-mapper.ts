import { BOOKING_SERVICE_TYPES } from "@/lib/booking-types";
import type {
  ArtistService,
  ArtistServiceSource,
  PublicArtistServiceDto,
} from "@/lib/artist-services/artist-service-types";

export type ArtistServiceRow = {
  id: string;
  artist_id: string;
  name: string;
  description: string | null;
  duration_minutes: number;
  price_min: number | string | null;
  price_max: number | string | null;
  is_active: boolean;
  sort_order: number;
  service_category: string | null;
  source: string;
};

function toNumberOrNull(value: unknown): number | null {
  if (value == null || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function parseServiceCategory(raw: string | null): ArtistService["serviceCategory"] {
  if (!raw) return null;
  return (BOOKING_SERVICE_TYPES as readonly string[]).includes(raw)
    ? (raw as ArtistService["serviceCategory"])
    : null;
}

function parseSource(raw: string): ArtistServiceSource {
  if (raw === "service_packages" || raw === "pricing") return raw;
  return "manual";
}

export function mapArtistServiceRow(row: ArtistServiceRow): ArtistService {
  return {
    id: String(row.id),
    artistId: String(row.artist_id),
    name: row.name,
    description: row.description?.trim() ? row.description.trim() : undefined,
    durationMinutes: Number(row.duration_minutes),
    priceMin: toNumberOrNull(row.price_min),
    priceMax: toNumberOrNull(row.price_max),
    isActive: Boolean(row.is_active),
    sortOrder: Number(row.sort_order ?? 0),
    serviceCategory: parseServiceCategory(row.service_category),
    source: parseSource(row.source),
  };
}

export function toPublicArtistServiceDto(service: ArtistService): PublicArtistServiceDto {
  return {
    id: service.id,
    name: service.name,
    description: service.description,
    durationMinutes: service.durationMinutes,
    priceMin: service.priceMin,
    priceMax: service.priceMax,
    serviceCategory: service.serviceCategory,
    sortOrder: service.sortOrder,
  };
}
