import type { SupabaseClient } from "@supabase/supabase-js";
import {
  mapArtistServiceRow,
  toPublicArtistServiceDto,
  type ArtistServiceRow,
} from "@/lib/artist-services/artist-service-mapper";
import type {
  ArtistService,
  PublicArtistRef,
  PublicArtistServiceDto,
} from "@/lib/artist-services/artist-service-types";

const artistServiceSelect = `
  id,
  artist_id,
  name,
  description,
  duration_minutes,
  price_min,
  price_max,
  is_active,
  sort_order,
  service_category,
  source
` as const;

const publicArtistSelect =
  "id, username, role, is_public_profile, artist_verification_status, account_status" as const;

export async function resolvePublicArtistByUsername(
  supabase: SupabaseClient,
  username: string,
): Promise<PublicArtistRef | null> {
  const trimmed = username.trim();
  if (!trimmed) return null;

  const { data, error } = await supabase
    .from("users")
    .select(publicArtistSelect)
    .ilike("username", trimmed)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: String(data.id),
    username: String(data.username),
    role: String(data.role),
    isPublicProfile: Boolean(data.is_public_profile),
    artistVerificationStatus: String(data.artist_verification_status ?? "none"),
    accountStatus: String(data.account_status ?? "active"),
  };
}

export async function listActiveArtistServices(
  supabase: SupabaseClient,
  artistId: string,
): Promise<ArtistService[]> {
  const { data, error } = await supabase
    .from("artist_services")
    .select(artistServiceSelect)
    .eq("artist_id", artistId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) {
    console.warn("[artist_services] listActiveArtistServices:", error.message);
    return [];
  }

  return (data ?? []).map((row) => mapArtistServiceRow(row as ArtistServiceRow));
}

export async function listPublicArtistServicesByUsername(
  supabase: SupabaseClient,
  username: string,
): Promise<{ artist: PublicArtistRef; services: PublicArtistServiceDto[] } | null> {
  const artist = await resolvePublicArtistByUsername(supabase, username);
  if (!artist) return null;
  if (artist.role !== "makeup_artist" || !artist.isPublicProfile) return null;

  const services = await listActiveArtistServices(supabase, artist.id);
  return {
    artist,
    services: services.map(toPublicArtistServiceDto),
  };
}
