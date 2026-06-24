import { AppRoutes } from "@/lib/app-routes";

/** Build `/book/[username]` href with optional pre-selected service. */
export function buildArtistBookHref(bookBase: string, serviceId?: string | null): string {
  const id = serviceId?.trim();
  if (!id) return bookBase;
  const joiner = bookBase.includes("?") ? "&" : "?";
  return `${bookBase}${joiner}serviceId=${encodeURIComponent(id)}`;
}

export function buildArtistBookLoginHref(
  bookBase: string,
  serviceId?: string | null,
): string {
  return `${AppRoutes.login}?next=${encodeURIComponent(buildArtistBookHref(bookBase, serviceId))}`;
}
