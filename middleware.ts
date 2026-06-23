import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/update-session";

export async function middleware(request: NextRequest) {
  return updateSession(request);
}

/** Refresh session only on routes that need auth — skip `/` and public discovery for faster dev loads. */
export const config = {
  matcher: [
    "/dashboard/:path*",
    "/account",
    "/auth/:path*",
    "/api/:path*",
    "/book/:path*",
    "/book-model/:path*",
  ],
};
