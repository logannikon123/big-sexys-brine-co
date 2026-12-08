import { updateSession } from "@/lib/supabase/middleware";
import type { NextRequest } from "next/server";

// Next.js runs this before every /admin page to refresh the sign-in and send
// anyone who isn't an admin to the login page. Next.js 16 calls this file
// "proxy"; it was "middleware" before.
export async function proxy(request: NextRequest) {
  return await updateSession(request);
}

export const config = {
  matcher: ["/admin/:path*"],
};
