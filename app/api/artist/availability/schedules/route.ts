import { NextResponse } from "next/server";
import { fetchDbAuthRow } from "@/lib/auth/fetch-db-auth-row";
import type { WeeklyScheduleInput } from "@/lib/availability/availability-types";
import {
  listWeeklySchedulesForOwner,
  replaceWeeklySchedules,
} from "@/lib/availability/availability-repository";
import { createRouteSupabase } from "@/lib/supabase/create-route-supabase";

const VALIDATION_ERRORS: Record<string, string> = {
  schedules_required: "availability.errors.schedulesRequired",
  invalid_weekday: "availability.errors.invalidWeekday",
  duplicate_weekday: "availability.errors.duplicateWeekday",
  invalid_time: "availability.errors.invalidTime",
  invalid_time_range: "availability.errors.invalidTimeRange",
};

async function requireMakeupArtist() {
  const supabase = await createRouteSupabase();
  const {
    data: { user },
    error: authErr,
  } = await supabase.auth.getUser();

  if (authErr || !user) {
    return { error: NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 }) };
  }

  const authRow = await fetchDbAuthRow(supabase, user.id);
  if (!authRow.row || authRow.row.account_status !== "active") {
    return { error: NextResponse.json({ success: false, error: "Forbidden" }, { status: 403 }) };
  }

  if (authRow.row.role !== "makeup_artist") {
    return {
      error: NextResponse.json(
        { success: false, error: "Only makeup artists can manage availability" },
        { status: 403 },
      ),
    };
  }

  return { supabase, artistId: user.id };
}

export async function GET() {
  try {
    const gate = await requireMakeupArtist();
    if ("error" in gate && gate.error) return gate.error;

    const { supabase, artistId } = gate as { supabase: Awaited<ReturnType<typeof createRouteSupabase>>; artistId: string };
    const schedules = await listWeeklySchedulesForOwner(supabase, artistId);

    return NextResponse.json({
      success: true,
      schedules: schedules.map((s) => ({
        id: s.id,
        weekday: s.weekday,
        startTime: s.startTime,
        endTime: s.endTime,
        isActive: s.isActive,
      })),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

type PutBody = {
  schedules?: WeeklyScheduleInput[];
};

export async function PUT(request: Request) {
  try {
    const gate = await requireMakeupArtist();
    if ("error" in gate && gate.error) return gate.error;

    const { supabase, artistId } = gate as { supabase: Awaited<ReturnType<typeof createRouteSupabase>>; artistId: string };
    const body = (await request.json()) as PutBody;

    if (!Array.isArray(body.schedules)) {
      return NextResponse.json(
        { success: false, error: "schedules array required", messageKey: VALIDATION_ERRORS.schedules_required },
        { status: 400 },
      );
    }

    const result = await replaceWeeklySchedules(supabase, artistId, body.schedules);

    if (!result.ok) {
      const messageKey = VALIDATION_ERRORS[result.error] ?? "availability.errors.saveFailed";
      return NextResponse.json(
        { success: false, error: result.error, messageKey },
        { status: 400 },
      );
    }

    const schedules = await listWeeklySchedulesForOwner(supabase, artistId);

    return NextResponse.json({
      success: true,
      schedules: schedules.map((s) => ({
        id: s.id,
        weekday: s.weekday,
        startTime: s.startTime,
        endTime: s.endTime,
        isActive: s.isActive,
      })),
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
