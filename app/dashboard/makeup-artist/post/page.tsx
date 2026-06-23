"use client";

import { FormEvent, Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { useLanguage } from "@/components/providers/language-provider";
import { useAuth } from "@/components/providers/auth-provider";
import { PortfolioVideoPreview } from "@/components/portfolio/portfolio-video-preview";
import { AppButton } from "@/components/ui/app-button";
import { Notice } from "@/components/ui/notice";
import { PortfolioMediaPreviewCard } from "@/components/upload/portfolio-media-preview-card";
import { UploadFeedbackToast } from "@/components/upload/upload-feedback-toast";
import { UploadZone } from "@/components/upload/upload-zone";
import { glamora } from "@/lib/ui/design-tokens";
import type { PortfolioItem } from "@/lib/auth-types";
import { AppRoutes } from "@/lib/app-routes";
import {
  dedupePortfolioItems,
  portfolioItemDedupeKey,
  uniqueNonEmptyStrings,
} from "@/lib/portfolio-media";
import { logPortfolioState } from "@/lib/portfolio/portfolio-state-debug";
import { loadArtistPortfolioItemsForUser } from "@/lib/portfolio/fetch-artist-portfolio";
import { useArtistPortfolioItems } from "@/lib/portfolio/use-artist-portfolio-items";
import { MAX_PORTFOLIO_VIDEO_BYTES, portfolioItemsToUrlLists } from "@/lib/portfolio/portfolio-media-upload";
import {
  mapPortfolioApiError,
  preparePortfolioItemsForSaveViaApi,
  uploadPortfolioImageViaApi,
  uploadPortfolioVideoViaApi,
} from "@/lib/portfolio/portfolio-upload-client";
import { normalizeServicePackages } from "@/lib/service-packages";

/** Tổng số ảnh + video trong portfolio. */
const MAX_PORTFOLIO_ITEMS = 40;

/** Khung beauty chuẩn portrait 4:5, crop giữ trọng tâm — không resize/chất lượng ảnh gốc khi lưu. */
function BeautyStillPreview({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);

  return (
    <div className="relative mx-auto w-full max-w-[260px] overflow-hidden rounded-2xl bg-neutral-100 shadow-[inset_0_0_0_1px_rgba(0,0,0,0.06)] ring-1 ring-black/10">
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-neutral-50">
        {!loaded ? (
          <div
            className="absolute inset-0 animate-pulse bg-gradient-to-br from-[var(--glamora-rose-soft)] via-white to-neutral-100"
            aria-hidden
          />
        ) : null}
        <img
          src={src}
          alt=""
          className={`h-full w-full object-cover object-center transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
          loading="lazy"
          onLoad={() => setLoaded(true)}
        />
      </div>
    </div>
  );
}

function MakeupArtistPostPageInner() {
  const { t } = useLanguage();
  const { user, authUser, updateProfile, refreshUser } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const freshEntry = searchParams.get("fresh") === "1";
  const fileRef = useRef<HTMLInputElement>(null);
  const userId = user?.id ?? authUser?.id;
  const {
    items: portfolioItems,
    setItems: setPortfolioItems,
    reloadFromDb,
    markAccountLoadedWithoutFetch,
  } = useArtistPortfolioItems({
    userId,
    enabled: Boolean(userId) && !freshEntry,
  });
  /** Current session uploads only — never mixed into saved gallery until save. */
  const [draftUploads, setDraftUploads] = useState<PortfolioItem[]>([]);
  const [pickedFiles, setPickedFiles] = useState<File[]>([]);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  useEffect(() => {
    logPortfolioState(draftUploads, portfolioItems);
  }, [draftUploads, portfolioItems]);

  /** `?fresh=1`: empty form — do not auto-load DB rows into draft. */
  useEffect(() => {
    if (!user || !freshEntry) return;
    setPortfolioItems([]);
    setDraftUploads([]);
    markAccountLoadedWithoutFetch();
    setPickedFiles([]);
    setNotice(null);
    if (fileRef.current) fileRef.current.value = "";
    router.replace(AppRoutes.dashboardMakeupArtistPost, { scroll: false });
  }, [user, freshEntry, router, setPortfolioItems, markAccountLoadedWithoutFetch]);

  const draftImageItems = useMemo(
    () => draftUploads.filter((i) => i.kind === "image"),
    [draftUploads],
  );
  const draftVideoItems = useMemo(
    () => draftUploads.filter((i) => i.kind === "video"),
    [draftUploads],
  );
  const savedImageItems = useMemo(
    () => portfolioItems.filter((i) => i.kind === "image"),
    [portfolioItems],
  );
  const savedVideoItems = useMemo(
    () => portfolioItems.filter((i) => i.kind === "video"),
    [portfolioItems],
  );

  const packagesNorm = useMemo(
    () => (user ? normalizeServicePackages(user.servicePackages ?? []) : []),
    [user?.servicePackages],
  );

  const packageNameOptions = useMemo(() => {
    const fromProfile = packagesNorm.map((p) => p.name.trim()).filter(Boolean);
    const fromItems = uniqueNonEmptyStrings(
      [...portfolioItems, ...draftUploads].map((i) => i.packageName),
    );
    return uniqueNonEmptyStrings([...fromProfile, ...fromItems]);
  }, [packagesNorm, portfolioItems, draftUploads]);

  const styleOptions = useMemo(() => {
    const specs = user?.specialties ?? [];
    const fromItems = uniqueNonEmptyStrings(
      [...portfolioItems, ...draftUploads].map((i) => i.styleTag),
    );
    return uniqueNonEmptyStrings([...specs, ...fromItems]);
  }, [user?.specialties, portfolioItems, draftUploads]);

  const albumOptions = useMemo(
    () => uniqueNonEmptyStrings([...portfolioItems, ...draftUploads].map((i) => i.album)),
    [portfolioItems, draftUploads],
  );

  function patchDraftItem(
    id: string,
    patch: Partial<Pick<PortfolioItem, "album" | "styleTag" | "packageName">>,
  ) {
    setDraftUploads((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  function patchSavedItem(
    id: string,
    patch: Partial<Pick<PortfolioItem, "album" | "styleTag" | "packageName">>,
  ) {
    setPortfolioItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  function removeDraftItem(id: string) {
    setDraftUploads((prev) => prev.filter((it) => it.id !== id));
  }

  function removeSavedItem(id: string) {
    setPortfolioItems((prev) => prev.filter((it) => it.id !== id));
  }

  function renderClassificationMeta(
    item: PortfolioItem,
    onPatch: (id: string, patch: Partial<Pick<PortfolioItem, "album" | "styleTag" | "packageName">>) => void,
  ) {
    return (
      <div className="grid min-w-0 gap-3 md:grid-cols-3">
        <label className="block text-xs font-semibold text-gray-600">
          {t("dashboard.portfolioPreviewPage.colAlbum")}
          <input
            value={item.album ?? ""}
            onChange={(e) => onPatch(item.id, { album: e.target.value })}
            list="post-page-album-suggestions"
            className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm text-black outline-none focus:border-pink-300 focus:ring-2 focus:ring-pink-100"
            placeholder="—"
          />
        </label>
        <label className="block text-xs font-semibold text-gray-600">
          {t("dashboard.portfolioPreviewPage.colStyle")}
          <input
            value={item.styleTag ?? ""}
            onChange={(e) => onPatch(item.id, { styleTag: e.target.value })}
            list="post-page-style-suggestions"
            className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm text-black outline-none focus:border-pink-300 focus:ring-2 focus:ring-pink-100"
            placeholder="—"
          />
        </label>
        <label className="block text-xs font-semibold text-gray-600">
          {t("dashboard.portfolioPreviewPage.colPackage")}
          <select
            value={item.packageName ?? ""}
            onChange={(e) => onPatch(item.id, { packageName: e.target.value || undefined })}
            className="mt-1 w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-sm text-black outline-none focus:border-pink-300 focus:ring-2 focus:ring-pink-100"
          >
            <option value="">—</option>
            {packageNameOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
      </div>
    );
  }

  function onFileInputChange(files: FileList | null) {
    if (!files?.length) {
      setPickedFiles([]);
      return;
    }
    setPickedFiles(Array.from(files));
    setNotice(null);
  }

  async function handleUploadFromPicker() {
    if (!pickedFiles.length || uploading) return;
    const userId = user?.id ?? authUser?.id;
    if (!userId) {
      setNotice({ type: "error", message: t("authMessages.noAuthenticatedUser") });
      return;
    }

    setNotice(null);
    setToast(null);
    setUploading(true);
    setUploadProgress(0);

    const newEntries: PortfolioItem[] = [];
    let added = 0;
    const files = [...pickedFiles];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i]!;
        setUploadProgress(Math.round(((i + 0.5) / files.length) * 100));

        const isImage = file.type.startsWith("image/");
        const isVideo = file.type.startsWith("video/");

        if (!isImage && !isVideo) {
          continue;
        }

        if (isVideo && file.size > MAX_PORTFOLIO_VIDEO_BYTES) {
          setNotice({ type: "error", message: t("dashboard.artistPostPage.videoFileTooLarge") });
          continue;
        }

        try {
          const entry = isImage
            ? await uploadPortfolioImageViaApi(userId, file)
            : await uploadPortfolioVideoViaApi(userId, file);
          newEntries.push(entry);
          added += 1;
        } catch (err) {
          console.error("[portfolio upload]", err);
          const key = mapPortfolioApiError(err);
          setNotice({ type: "error", message: t(key) });
        }
      }

      if (newEntries.length > 0) {
        const total = dedupePortfolioItems([...portfolioItems, ...newEntries]).length;
        if (total > MAX_PORTFOLIO_ITEMS) {
          setNotice({
            type: "error",
            message: t("dashboard.artistPostPage.maxImages").replace("{max}", String(MAX_PORTFOLIO_ITEMS)),
          });
        } else {
          setDraftUploads([]);
          const rows = await reloadFromDb();
          setPortfolioItems(rows);
          logPortfolioState([], rows);
        }
      }
      setPickedFiles([]);
      if (fileRef.current) fileRef.current.value = "";

      setUploadProgress(100);
      if (added > 0) {
        setToast({
          type: "success",
          message: t("dashboard.artistPostPage.uploadSuccess").replace("{count}", String(added)),
        });
      }
    } catch (err) {
      console.error("[portfolio upload]", err);
      setToast({ type: "error", message: t(mapPortfolioApiError(err)) });
    } finally {
      setUploading(false);
      setUploadProgress(null);
    }
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (loading || uploading) return;
    const userId = user?.id ?? authUser?.id;
    if (!userId) {
      setNotice({ type: "error", message: t("authMessages.noAuthenticatedUser") });
      return;
    }

    setLoading(true);
    setNotice(null);
    setToast(null);

    try {
      const dbRows = await loadArtistPortfolioItemsForUser(userId);
      const localKeys = new Set(portfolioItems.map((i) => portfolioItemDedupeKey(i)));
      const missingFromLocal = dbRows.filter((r) => !localKeys.has(portfolioItemDedupeKey(r)));
      const saveSource = dedupePortfolioItems([...portfolioItems, ...missingFromLocal]);
      console.log("[PORTFOLIO SAVE] before save count", saveSource.length);

      const prepared = dedupePortfolioItems(
        await preparePortfolioItemsForSaveViaApi(saveSource, (index, total) => {
          setUploadProgress(Math.round(((index + 0.5) / Math.max(total, 1)) * 100));
        }),
      );
      const { images, videos } = portfolioItemsToUrlLists(prepared);

      const result = await updateProfile({
        portfolioImageUrls: images,
        portfolioVideoUrls: videos,
        portfolioItems: prepared,
      });

      if (result.ok) {
        await refreshUser();
        setDraftUploads([]);
        const rows = await reloadFromDb();
        console.log("[PORTFOLIO SAVE] after refetch count", rows.length);
        logPortfolioState([], rows);
        setToast({ type: "success", message: t("dashboard.artistPostPage.saveSuccess") });
        setNotice(null);
        setPickedFiles([]);
        if (fileRef.current) fileRef.current.value = "";
      } else {
        const msg = t(result.messageKey);
        setNotice({ type: "error", message: msg });
        setToast({ type: "error", message: msg });
      }
    } catch (err) {
      console.error("[portfolio save]", err);
      const msg = t(mapPortfolioApiError(err));
      setNotice({ type: "error", message: msg });
      setToast({ type: "error", message: msg });
    } finally {
      setLoading(false);
      setUploadProgress(null);
    }
  }

  const pickedLabel =
    pickedFiles.length > 0
      ? t("dashboard.artistPostPage.filesPicked").replace("{count}", String(pickedFiles.length))
      : t("dashboard.artistPostPage.filesPickedNone");

  const uploadBusyLabel =
    uploadProgress != null && uploadProgress < 70
      ? t("dashboard.artistPostPage.uploadReading")
      : t("dashboard.artistPostPage.uploadProcessing");

  return (
          <DashboardShell title={t("dashboard.artistPostPage.title")} hideProfileCard>
        <UploadFeedbackToast
          open={Boolean(toast)}
          type={toast?.type ?? "info"}
          message={toast?.message ?? ""}
          onClose={() => setToast(null)}
        />
        <div className={`mb-6 ${glamora.cardElevated} sm:p-8`}>
          <p className={glamora.subtitle}>{t("dashboard.artistPostPage.subtitle")}</p>
          <p className="mt-2 text-xs text-gray-500">{t("dashboard.artistPostPage.hint")}</p>

          <UploadZone
            title={t("dashboard.artistPostPage.uploadZoneTitle")}
            busy={uploading}
            progress={uploadProgress}
            progressLabel={t("dashboard.artistPostPage.uploadProgressLabel")}
            busyLabel={uploadBusyLabel}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              multiple
              className="sr-only"
              aria-label={t("dashboard.artistPostPage.chooseFiles")}
              onChange={(e) => onFileInputChange(e.target.files)}
            />
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <AppButton
                type="button"
                variant="secondary"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                {t("dashboard.artistPostPage.chooseFiles")}
              </AppButton>
              <AppButton
                type="button"
                loading={uploading}
                loadingLabel={uploadBusyLabel}
                disabled={pickedFiles.length === 0 || uploading}
                onClick={() => void handleUploadFromPicker()}
              >
                {t("dashboard.artistPostPage.uploadAdd")}
              </AppButton>
            </div>
            <p className="mt-3 text-xs text-gray-600">{pickedLabel}</p>
          </UploadZone>

          {draftUploads.length > 0 ? (
            <div className="mt-8">
              <h3 className="text-sm font-semibold text-black">{t("dashboard.artistPostPage.uploadPreviewTitle")}</h3>
              <p className="mt-1 text-xs text-gray-500" aria-live="polite">
                {t("dashboard.artistPostPage.uploadPreviewHint").replace("{count}", String(draftUploads.length))}
              </p>
              <div className="mt-6 space-y-10">
                {draftImageItems.length > 0 ? (
                  <ul className="space-y-8">
                    {draftImageItems.map((item) => (
                      <PortfolioMediaPreviewCard
                        key={item.id}
                        preview={<BeautyStillPreview src={item.url} />}
                        onRemove={() => removeDraftItem(item.id)}
                        removeLabel={t("dashboard.artistPostPage.remove")}
                        meta={renderClassificationMeta(item, patchDraftItem)}
                      />
                    ))}
                  </ul>
                ) : null}
                {draftVideoItems.length > 0 ? (
                  <ul className="space-y-8">
                    {draftVideoItems.map((item) => (
                      <PortfolioMediaPreviewCard
                        key={item.id}
                        className="sm:items-start"
                        preview={
                          <div className="w-full min-w-0 sm:max-w-md">
                            <PortfolioVideoPreview url={item.url} />
                          </div>
                        }
                        onRemove={() => removeDraftItem(item.id)}
                        removeLabel={t("dashboard.artistPostPage.remove")}
                        meta={renderClassificationMeta(item, patchDraftItem)}
                      />
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          ) : null}

          <form className="mt-10 space-y-8" onSubmit={handleSave}>
            <div>
              <p className="text-xs text-gray-400" aria-live="polite">
                {t("dashboard.artistPostPage.savedGalleryCount").replace("{count}", String(portfolioItems.length))}
              </p>
              <h3 className="text-sm font-semibold text-black">{t("dashboard.artistPostPage.currentMedia")}</h3>
              <p className="mt-2 text-sm leading-relaxed text-gray-700">{t("dashboard.artistPostPage.classificationIntro")}</p>

              {portfolioItems.length === 0 ? (
                <p className="mt-4 text-sm text-gray-500">{t("dashboard.artistPostPage.noMedia")}</p>
              ) : (
                <div className="mt-6 space-y-10">
                  {savedImageItems.length > 0 ? (
                    <div>
                      <ul className="space-y-8">
                        {savedImageItems.map((item) => (
                          <PortfolioMediaPreviewCard
                            key={item.id}
                            preview={<BeautyStillPreview src={item.url} />}
                            onRemove={() => removeSavedItem(item.id)}
                            removeLabel={t("dashboard.artistPostPage.remove")}
                            meta={renderClassificationMeta(item, patchSavedItem)}
                          />
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {savedVideoItems.length > 0 ? (
                    <div>
                      <ul className="space-y-8">
                        {savedVideoItems.map((item) => (
                          <PortfolioMediaPreviewCard
                            key={item.id}
                            className="sm:items-start"
                            preview={
                              <div className="w-full min-w-0 sm:max-w-md">
                                <PortfolioVideoPreview url={item.url} />
                              </div>
                            }
                            onRemove={() => removeSavedItem(item.id)}
                            removeLabel={t("dashboard.artistPostPage.remove")}
                            meta={renderClassificationMeta(item, patchSavedItem)}
                          />
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            <datalist id="post-page-album-suggestions">
              {albumOptions.map((a) => (
                <option key={a} value={a} />
              ))}
            </datalist>
            <datalist id="post-page-style-suggestions">
              {styleOptions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>

            {notice ? <Notice type={notice.type} message={notice.message} /> : null}

            <div className="flex flex-wrap gap-2">
              <AppButton
                type="submit"
                loading={loading}
                loadingLabel={t("dashboard.artistPostPage.savePublishing")}
                disabled={loading || uploading || (portfolioItems.length === 0 && draftUploads.length === 0)}
              >
                {t("dashboard.artistPostPage.savePortfolio")}
              </AppButton>
              <Link
                href={AppRoutes.dashboardMakeupArtist}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-black/15 bg-white px-5 text-sm font-semibold text-black transition hover:bg-black hover:text-white"
              >
                {t("account.backDashboard")}
              </Link>
            </div>
          </form>
        </div>
      </DashboardShell>
  );
}

function MakeupArtistPostPageFallback() {
  const { t } = useLanguage();
  return (
          <DashboardShell title={t("dashboard.artistPostPage.title")} hideProfileCard>
        <div
          className="mb-6 min-h-[40vh] rounded-3xl border border-black/10 bg-white p-6 shadow-sm sm:p-8"
          aria-busy
        />
      </DashboardShell>
  );
}

export default function MakeupArtistPostPage() {
  return (
    <Suspense fallback={<MakeupArtistPostPageFallback />}>
      <MakeupArtistPostPageInner />
    </Suspense>
  );
}
