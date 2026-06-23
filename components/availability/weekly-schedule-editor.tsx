"use client";

import type { WeeklyScheduleInput } from "@/lib/availability/availability-types";
import { WEEKDAY_ORDER } from "@/lib/availability/weekly-schedule-form";
import { glamora } from "@/lib/ui/design-tokens";
import { useLanguage } from "@/components/providers/language-provider";

type WeeklyScheduleEditorProps = {
  value: WeeklyScheduleInput[];
  onChange: (next: WeeklyScheduleInput[]) => void;
  disabled?: boolean;
};

function rowForWeekday(rows: WeeklyScheduleInput[], weekday: number): WeeklyScheduleInput {
  return (
    rows.find((r) => r.weekday === weekday) ?? {
      weekday,
      startTime: "09:00",
      endTime: "18:00",
      isActive: false,
    }
  );
}

function updateWeekday(
  rows: WeeklyScheduleInput[],
  weekday: number,
  patch: Partial<WeeklyScheduleInput>,
): WeeklyScheduleInput[] {
  const existing = rowForWeekday(rows, weekday);
  const next = { ...existing, ...patch, weekday };
  const others = rows.filter((r) => r.weekday !== weekday);
  return [...others, next].sort((a, b) => a.weekday - b.weekday);
}

export function WeeklyScheduleEditor({ value, onChange, disabled }: WeeklyScheduleEditorProps) {
  const { t } = useLanguage();

  return (
    <div className="space-y-3">
      <div className="hidden gap-3 px-1 text-xs font-medium text-gray-500 sm:grid sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)]">
        <span>{t("availability.colDay")}</span>
        <span>{t("availability.colActive")}</span>
        <span>{t("availability.colStart")}</span>
        <span>{t("availability.colEnd")}</span>
      </div>

      {WEEKDAY_ORDER.map((weekday) => {
        const row = rowForWeekday(value, weekday);
        const inactive = disabled || !row.isActive;

        return (
          <div
            key={weekday}
            className={`${glamora.card} ${glamora.cardPadding} grid gap-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1fr)] sm:items-center`}
          >
            <div className="flex items-center justify-between gap-2 sm:block">
              <span className="text-sm font-semibold text-black">{t(`availability.weekdays.${weekday}`)}</span>
              <label className="flex items-center gap-2 sm:hidden">
                <input
                  type="checkbox"
                  checked={row.isActive}
                  disabled={disabled}
                  onChange={(e) => onChange(updateWeekday(value, weekday, { isActive: e.target.checked }))}
                  className="h-4 w-4 rounded border-gray-300 text-pink-600 focus:ring-pink-200"
                />
                <span className="text-xs text-gray-600">{t("availability.colActive")}</span>
              </label>
            </div>

            <label className="hidden items-center gap-2 sm:flex">
              <input
                type="checkbox"
                checked={row.isActive}
                disabled={disabled}
                onChange={(e) => onChange(updateWeekday(value, weekday, { isActive: e.target.checked }))}
                className="h-4 w-4 rounded border-gray-300 text-pink-600 focus:ring-pink-200"
                aria-label={`${t(`availability.weekdays.${weekday}`)} ${t("availability.colActive")}`}
              />
              <span className="text-xs text-gray-600">
                {row.isActive ? t("availability.activeYes") : t("availability.activeNo")}
              </span>
            </label>

            <label className="block min-w-0">
              <span className={`${glamora.fieldLabel} sm:sr-only`}>{t("availability.colStart")}</span>
              <input
                type="time"
                value={row.startTime}
                disabled={inactive}
                onChange={(e) => onChange(updateWeekday(value, weekday, { startTime: e.target.value }))}
                className={glamora.field}
              />
            </label>

            <label className="block min-w-0">
              <span className={`${glamora.fieldLabel} sm:sr-only`}>{t("availability.colEnd")}</span>
              <input
                type="time"
                value={row.endTime}
                disabled={inactive}
                onChange={(e) => onChange(updateWeekday(value, weekday, { endTime: e.target.value }))}
                className={glamora.field}
              />
            </label>
          </div>
        );
      })}
    </div>
  );
}
