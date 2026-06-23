import type { SupabaseClient } from "@supabase/supabase-js";
import { checkBookingConflict } from "@/lib/bookings/bookings-repository";
import { isActiveBookingStatus } from "@/lib/booking/booking-status";
import type { BookingStatusDb } from "@/lib/booking/booking-status";
import { dayBoundsUtc } from "@/lib/availability/timezone";
import type {
  AvailabilityBlock,
  DayBooking,
  WeeklySchedule,
  WeeklyScheduleInput,
} from "@/lib/availability/availability-types";

/** Normalize Postgres `time` → `HH:mm` (slice(0,5) breaks values like `9:00:00` → `9:00:`). */
function formatTime(value: unknown): string {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const parts = raw.split(":");
  const hour = (parts[0] ?? "00").padStart(2, "0");
  const minute = (parts[1] ?? "00").slice(0, 2).padStart(2, "0");
  return `${hour}:${minute}`;
}

function mapWeeklyScheduleRow(row: {
  id: string;
  artist_id: string;
  weekday: number;
  start_time: unknown;
  end_time: unknown;
  is_active: boolean;
}): WeeklySchedule {
  return {
    id: String(row.id),
    artistId: String(row.artist_id),
    weekday: Number(row.weekday),
    startTime: formatTime(row.start_time),
    endTime: formatTime(row.end_time),
    isActive: Boolean(row.is_active),
  };
}

export async function getWeeklySchedules(
  supabase: SupabaseClient,
  artistId: string,
): Promise<WeeklySchedule[]> {
  const { data, error } = await supabase
    .from("artist_weekly_schedules")
    .select("id, artist_id, weekday, start_time, end_time, is_active")
    .eq("artist_id", artistId)
    .eq("is_active", true)
    .order("weekday")
    .order("start_time");

  if (error) {
    console.warn("[AVAILABILITY DEBUG] weekly schedules query error:", {
      artistId,
      code: error.code,
      message: error.message,
      details: error.details,
    });
    return [];
  }

  console.log("[AVAILABILITY DEBUG] 3. raw weekly schedules from DB:", {
    artistId,
    rowCount: data?.length ?? 0,
    rows: (data ?? []).map((r) => ({
      id: r.id,
      artist_id: r.artist_id,
      weekday: r.weekday,
      start_time: r.start_time,
      start_time_type: typeof r.start_time,
      end_time: r.end_time,
      end_time_type: typeof r.end_time,
      is_active: r.is_active,
    })),
  });

  const mapped = (data ?? []).map((row) => {
    const startTime = formatTime(row.start_time);
    const endTime = formatTime(row.end_time);
    console.log("[AVAILABILITY DEBUG] formatTime parse:", {
      id: row.id,
      rawStart: row.start_time,
      formattedStart: startTime,
      rawEnd: row.end_time,
      formattedEnd: endTime,
      legacySliceStart: String(row.start_time ?? "").slice(0, 5),
      legacySliceEnd: String(row.end_time ?? "").slice(0, 5),
    });
    return mapWeeklyScheduleRow(row);
  });

  console.log("[AVAILABILITY DEBUG] mapped weekly schedules:", mapped);

  return mapped;
}

/** All schedule rows for the owner editor (includes inactive days). */
export async function listWeeklySchedulesForOwner(
  supabase: SupabaseClient,
  artistId: string,
): Promise<WeeklySchedule[]> {
  const { data, error } = await supabase
    .from("artist_weekly_schedules")
    .select("id, artist_id, weekday, start_time, end_time, is_active")
    .eq("artist_id", artistId)
    .order("weekday")
    .order("start_time");

  if (error) {
    console.warn("[availability] listWeeklySchedulesForOwner:", error.message);
    return [];
  }

  return (data ?? []).map((row) => mapWeeklyScheduleRow(row));
}

const TIME_HH_MM = /^([01]\d|2[0-3]):[0-5]\d$/;

export function validateWeeklyScheduleInputs(
  rows: WeeklyScheduleInput[],
): { ok: true } | { ok: false; message: string } {
  if (!Array.isArray(rows) || rows.length === 0) {
    return { ok: false, message: "schedules_required" };
  }

  const weekdays = new Set<number>();

  for (const row of rows) {
    if (!Number.isInteger(row.weekday) || row.weekday < 0 || row.weekday > 6) {
      return { ok: false, message: "invalid_weekday" };
    }
    if (weekdays.has(row.weekday)) {
      return { ok: false, message: "duplicate_weekday" };
    }
    weekdays.add(row.weekday);

    if (!row.isActive) continue;

    if (!TIME_HH_MM.test(row.startTime) || !TIME_HH_MM.test(row.endTime)) {
      return { ok: false, message: "invalid_time" };
    }
    if (row.startTime >= row.endTime) {
      return { ok: false, message: "invalid_time_range" };
    }
  }

  if (weekdays.size !== 7) {
    return { ok: false, message: "schedules_required" };
  }

  return { ok: true };
}

/** Replace all weekly schedule rows for an artist (owner CRUD). */
export async function replaceWeeklySchedules(
  supabase: SupabaseClient,
  artistId: string,
  rows: WeeklyScheduleInput[],
): Promise<{ ok: true } | { ok: false; error: string }> {
  const validation = validateWeeklyScheduleInputs(rows);
  if (!validation.ok) {
    return { ok: false, error: validation.message };
  }

  const { error: deleteError } = await supabase
    .from("artist_weekly_schedules")
    .delete()
    .eq("artist_id", artistId);

  if (deleteError) {
    return { ok: false, error: deleteError.message };
  }

  const inserts = rows.map((row) => ({
    artist_id: artistId,
    weekday: row.weekday,
    start_time: row.startTime,
    end_time: row.endTime,
    is_active: row.isActive,
  }));

  const { error: insertError } = await supabase.from("artist_weekly_schedules").insert(inserts);

  if (insertError) {
    return { ok: false, error: insertError.message };
  }

  return { ok: true };
}

export async function getAvailabilityBlocksForDay(
  supabase: SupabaseClient,
  artistId: string,
  dateIso: string,
): Promise<AvailabilityBlock[]> {
  const { dayStartUtc, dayEndUtc } = dayBoundsUtc(dateIso);

  const { data, error } = await supabase
    .from("artist_availability_blocks")
    .select("id, artist_id, start_at, end_at, reason")
    .eq("artist_id", artistId)
    .gt("end_at", dayStartUtc)
    .lt("start_at", dayEndUtc);

  if (error) {
    console.warn("[availability] blocks:", error.message);
    return [];
  }

  return (data ?? []).map((row) => ({
    id: String(row.id),
    artistId: String(row.artist_id),
    start_at: String(row.start_at),
    end_at: String(row.end_at),
    reason: row.reason ? String(row.reason) : undefined,
  }));
}

/** Active bookings overlapping a calendar day (excludes cancelled / rejected). */
export async function getBookingsForDay(
  supabase: SupabaseClient,
  artistId: string,
  dateIso: string,
): Promise<DayBooking[]> {
  const { dayStartUtc, dayEndUtc } = dayBoundsUtc(dateIso);

  const { data, error } = await supabase
    .from("bookings")
    .select("id, start_at, end_at, status")
    .eq("artist_id", artistId)
    .lt("start_at", dayEndUtc)
    .gt("end_at", dayStartUtc);

  if (error) {
    console.warn("[availability] bookings:", error.message);
    return [];
  }

  return (data ?? [])
    .filter((row) => isActiveBookingStatus(String(row.status) as BookingStatusDb))
    .map((row) => ({
      id: String(row.id),
      start_at: String(row.start_at),
      end_at: String(row.end_at),
      status: String(row.status),
    }));
}

/** Authoritative overlap check via `public.booking_has_conflict` RPC. */
export async function hasBookingConflict(
  supabase: SupabaseClient,
  artistId: string,
  startAt: string,
  endAt: string,
  excludeBookingId?: string,
): Promise<boolean> {
  const conflict = await checkBookingConflict(
    supabase,
    artistId,
    startAt,
    endAt,
    excludeBookingId,
  );

  if (conflict) {
    console.log("[BOOKING CONFLICT]", { artistId, startAt, endAt });
  }

  return conflict;
}
