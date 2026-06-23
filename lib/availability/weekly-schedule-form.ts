import type { WeeklySchedule, WeeklyScheduleInput } from "@/lib/availability/availability-types";

/** Monday-first display order (matches Vietnamese business week). */
export const WEEKDAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export function defaultWeeklyScheduleInputs(): WeeklyScheduleInput[] {
  return [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    startTime: "09:00",
    endTime: "18:00",
    isActive: weekday >= 1 && weekday <= 6,
  }));
}

/** Merge DB rows into a full 7-day editor state. */
export function mergeWeeklySchedulesForEditor(loaded: WeeklySchedule[]): WeeklyScheduleInput[] {
  if (loaded.length === 0) {
    return defaultWeeklyScheduleInputs();
  }

  const byDay = new Map<number, WeeklySchedule>();
  for (const row of loaded) {
    if (!byDay.has(row.weekday)) {
      byDay.set(row.weekday, row);
    }
  }

  return [0, 1, 2, 3, 4, 5, 6].map((weekday) => {
    const row = byDay.get(weekday);
    if (row) {
      return {
        weekday,
        startTime: row.startTime,
        endTime: row.endTime,
        isActive: row.isActive,
      };
    }
    return {
      weekday,
      startTime: "09:00",
      endTime: "18:00",
      isActive: false,
    };
  });
}
