"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlbumMediaTile,
  groupPortfolioByAlbum,
} from "@/components/portfolio/portfolio-album-grid";
import { PortfolioVideoPreview } from "@/components/portfolio/portfolio-video-preview";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/ui/section-header";
import { useLanguage } from "@/components/providers/language-provider";
import type { PortfolioItem } from "@/lib/auth-types";
import { glamora } from "@/lib/ui/design-tokens";

export type ArtistPortfolioSectionProps = {
  items: PortfolioItem[];
};

const ALL_ALBUM_KEY = "__all__";

export function ArtistPortfolioSection({ items }: ArtistPortfolioSectionProps) {
  const { t } = useLanguage();
  const uncategorizedLabel = t("dashboard.portfolioPreviewPage.albumUncategorized");

  const albumGroups = useMemo(
    () => groupPortfolioByAlbum(items, uncategorizedLabel),
    [items, uncategorizedLabel],
  );

  const [activeAlbumKey, setActiveAlbumKey] = useState(ALL_ALBUM_KEY);
  const [lightboxItem, setLightboxItem] = useState<PortfolioItem | null>(null);
  const [videoItem, setVideoItem] = useState<PortfolioItem | null>(null);

  const visibleItems = useMemo(() => {
    if (activeAlbumKey === ALL_ALBUM_KEY) return items;
    return albumGroups.find((g) => g.key === activeAlbumKey)?.items ?? [];
  }, [activeAlbumKey, albumGroups, items]);

  const lightboxImages = useMemo(
    () => visibleItems.filter((i) => i.kind === "image"),
    [visibleItems],
  );

  const closeOverlays = useCallback(() => {
    setLightboxItem(null);
    setVideoItem(null);
  }, []);

  useEffect(() => {
    if (!lightboxItem && !videoItem) return;

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") closeOverlays();
    }

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lightboxItem, videoItem, closeOverlays]);

  function handleTileClick(item: PortfolioItem) {
    if (item.kind === "image") {
      setVideoItem(null);
      setLightboxItem(item);
      return;
    }
    setLightboxItem(null);
    setVideoItem(item);
  }

  function showAdjacentImage(delta: number) {
    if (!lightboxItem) return;
    const idx = lightboxImages.findIndex((i) => i.id === lightboxItem.id);
    if (idx < 0) return;
    const next = lightboxImages[idx + delta];
    if (next) setLightboxItem(next);
  }

  const showAlbumChips = albumGroups.length > 1;

  return (
    <section className={`${glamora.cardElevated} ${glamora.cardPadding}`}>
      <SectionHeader
        eyebrow={t("profile.portfolioEyebrow")}
        title={t("profile.portfolioTitle")}
        subtitle={t("profile.portfolioSubtitle")}
      />

      <div className="mt-6">
        {items.length === 0 ? (
          <EmptyState title={t("profile.portfolioEmpty")} />
        ) : (
          <>
            {showAlbumChips ? (
              <div className="-mx-1 mb-5 flex gap-2 overflow-x-auto px-1 pb-1">
                <button
                  type="button"
                  onClick={() => setActiveAlbumKey(ALL_ALBUM_KEY)}
                  className={`${glamora.chip} shrink-0 transition ${
                    activeAlbumKey === ALL_ALBUM_KEY
                      ? "bg-black text-white ring-black"
                      : "bg-white text-gray-800 ring-[var(--glamora-border)] hover:bg-black/[0.04]"
                  }`}
                >
                  {t("profile.portfolioAlbumAll")}
                </button>
                {albumGroups.map((group) => (
                  <button
                    key={group.key}
                    type="button"
                    onClick={() => setActiveAlbumKey(group.key)}
                    className={`${glamora.chip} shrink-0 transition ${
                      activeAlbumKey === group.key
                        ? "bg-black text-white ring-black"
                        : "bg-white text-gray-800 ring-[var(--glamora-border)] hover:bg-black/[0.04]"
                    }`}
                  >
                    {group.label}
                    <span className="ml-1.5 tabular-nums opacity-70">({group.items.length})</span>
                  </button>
                ))}
              </div>
            ) : null}

            {visibleItems.length === 0 ? (
              <EmptyState title={t("profile.portfolioEmpty")} />
            ) : (
              <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
                {visibleItems.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleTileClick(item)}
                      className="block w-full overflow-hidden rounded-2xl ring-1 ring-black/5 transition hover:ring-[var(--glamora-rose)]/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--glamora-rose-ring)]"
                      aria-label={
                        item.kind === "image"
                          ? t("profile.portfolioPhotos")
                          : t("profile.portfolioVideos")
                      }
                    >
                      <AlbumMediaTile item={item} selectMode={false} selected={false} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>

      {lightboxItem ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t("profile.portfolioPhotos")}
          onClick={closeOverlays}
        >
          <button
            type="button"
            onClick={closeOverlays}
            className="absolute right-4 top-4 z-10 min-h-11 rounded-2xl bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-white/20"
          >
            {t("profile.portfolioLightboxClose")}
          </button>

          {lightboxImages.length > 1 ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  showAdjacentImage(-1);
                }}
                disabled={lightboxImages.findIndex((i) => i.id === lightboxItem.id) <= 0}
                className="absolute left-2 top-1/2 z-10 hidden min-h-11 min-w-11 -translate-y-1/2 rounded-full bg-white/10 text-lg text-white backdrop-blur hover:bg-white/20 disabled:opacity-30 sm:flex sm:items-center sm:justify-center"
                aria-hidden
              >
                ‹
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  showAdjacentImage(1);
                }}
                disabled={
                  lightboxImages.findIndex((i) => i.id === lightboxItem.id) >=
                  lightboxImages.length - 1
                }
                className="absolute right-2 top-1/2 z-10 hidden min-h-11 min-w-11 -translate-y-1/2 rounded-full bg-white/10 text-lg text-white backdrop-blur hover:bg-white/20 disabled:opacity-30 sm:flex sm:items-center sm:justify-center"
                aria-hidden
              >
                ›
              </button>
            </>
          ) : null}

          <img
            src={lightboxItem.url}
            alt=""
            className="max-h-[90vh] max-w-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}

      {videoItem ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={t("profile.portfolioVideos")}
          onClick={closeOverlays}
        >
          <div
            className="relative w-full max-w-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={closeOverlays}
              className="absolute -top-12 right-0 min-h-11 rounded-2xl bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur hover:bg-white/20"
            >
              {t("profile.portfolioVideoClose")}
            </button>
            <PortfolioVideoPreview url={videoItem.url} className="w-full" />
          </div>
        </div>
      ) : null}
    </section>
  );
}
