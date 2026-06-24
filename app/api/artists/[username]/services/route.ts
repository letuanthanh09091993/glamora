import { NextResponse } from "next/server";
import { listPublicArtistServicesByUsername } from "@/lib/artist-services/artist-services-repository";
import { createRouteSupabase } from "@/lib/supabase/create-route-supabase";

export async function GET(
  _request: Request,
  context: { params: Promise<{ username: string }> },
) {
  try {
    const { username } = await context.params;
    const decoded = decodeURIComponent(username ?? "").trim();

    if (!decoded) {
      return NextResponse.json(
        { success: false, error: "Username is required" },
        { status: 400 },
      );
    }

    const supabase = await createRouteSupabase();
    const result = await listPublicArtistServicesByUsername(supabase, decoded);

    if (!result) {
      return NextResponse.json(
        { success: false, error: "Artist not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      artistId: result.artist.id,
      username: result.artist.username,
      services: result.services,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Server error";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}
