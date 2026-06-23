"use client";

import { useCallback, useEffect, useState } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { WeeklyScheduleEditor } from "@/components/availability/weekly-schedule-editor";
import { AppButton } from "@/components/ui/app-button";
import { Notice } from "@/components/ui/notice";
import { LoadingState } from "@/components/ui/loading-state";
import { useAuth } from "@/components/providers/auth-provider";
import { useLanguage } from "@/components/providers/language-provider";
import type { WeeklyScheduleInput } from "@/lib/availability/availability-types";
import {
  defaultWeeklyScheduleInputs,
  mergeWeeklySchedulesForEditor,
} from "@/lib/availability/weekly-schedule-form";
import { GLAMORA_TIMEZONE } from "@/lib/availability/timezone";
import { glamora } from "@/lib/ui/design-tokens";

type SchedulesResponse = {
  success?: boolean;
  schedules?: {
    id: string;
    weekday: number;
    startTime: string;
    endTime: string;
    isActive: boolean;
  }[];
  messageKey?: string;
  error?: string;
};

export default function ArtistAvailabilityPage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const [rows, setRows] = useState<WeeklyScheduleInput[]>(defaultWeeklyScheduleInputs);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const loadSchedules = useCallback(async () => {
    setLoading(true);
    setNotice(null);
    try {
      const res = await fetch("/api/artist/availability/schedules");
      const json = (await res.json()) as SchedulesResponse;

      if (!res.ok || !json.success || !Array.isArray(json.schedules)) {
        setNotice({
          type: "error",
          message: json.messageKey ? t(json.messageKey) : t("availability.errors.loadFailed"),
        });
        setRows(defaultWeeklyScheduleInputs());
        return;
      }

      setRows(
        mergeWeeklySchedulesForEditor(
          json.schedules.map((s) => ({
            id: s.id,
            artistId: user?.id ?? "",
            weekday: s.weekday,
            startTime: s.startTime,
            endTime: s.endTime,
            isActive: s.isActive,
          })),
        ),
      );
    } catch {
      setNotice({ type: "error", message: t("availability.errors.loadFailed") });
      setRows(defaultWeeklyScheduleInputs());
    } finally {
      setLoading(false);
    }
  }, [t, user?.id]);

  useEffect(() => {
    if (!user || user.role !== "makeup_artist") {
      setLoading(false);
      return;
    }
    void loadSchedules();
  }, [user, loadSchedules]);

  async function handleSave() {
    setSaving(true);
    setNotice(null);

    try {
      const res = await fetch("/api/artist/availability/schedules", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schedules: rows }),
      });
      const json = (await res.json()) as SchedulesResponse;

      if (!res.ok || !json.success) {
        setNotice({
          type: "error",
          message: json.messageKey ? t(json.messageKey) : t("availability.errors.saveFailed"),
        });
        return;
      }

      if (Array.isArray(json.schedules)) {
        setRows(
          mergeWeeklySchedulesForEditor(
            json.schedules.map((s) => ({
              id: s.id,
              artistId: user?.id ?? "",
              weekday: s.weekday,
              startTime: s.startTime,
              endTime: s.endTime,
              isActive: s.isActive,
            })),
          ),
        );
      }

      setNotice({ type: "success", message: t("availability.saveSuccess") });
    } catch {
      setNotice({ type: "error", message: t("availability.errors.saveFailed") });
    } finally {
      setSaving(false);
    }
  }

  if (authLoading) {
    return <LoadingState message={t("common.loading")} fullScreen />;
  }

  if (!user || user.role !== "makeup_artist") {
    return (
      <DashboardShell title={t("availability.pageTitle")}>
        <Notice type="error" message={t("availability.errors.artistOnly")} />
      </DashboardShell>
    );
  }

  return (
    <DashboardShell title={t("availability.pageTitle")}>
      <div className={`${glamora.cardElevated} ${glamora.cardPadding} space-y-6`}>
        <div>
          <p className={glamora.eyebrow}>{t("availability.eyebrow")}</p>
          <h2 className={`${glamora.titleMd} mt-1`}>{t("availability.weeklyTitle")}</h2>
          <p className={`${glamora.subtitle} mt-2`}>
            {t("availability.weeklyHint")} ({t("availability.timezoneLabel")}: {GLAMORA_TIMEZONE})
          </p>
        </div>

        {notice ? <Notice type={notice.type} message={notice.message} /> : null}

        {loading ? (
          <LoadingState message={t("availability.loading")} className="py-12" />
        ) : (
          <WeeklyScheduleEditor value={rows} onChange={setRows} disabled={saving} />
        )}

        <div className="flex flex-col gap-3 border-t border-[var(--glamora-border)] pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-gray-500">{t("availability.saveHint")}</p>
          <AppButton type="button" loading={saving} disabled={loading} onClick={() => void handleSave()}>
            {t("availability.saveButton")}
          </AppButton>
        </div>
      </div>
    </DashboardShell>
  );
}
