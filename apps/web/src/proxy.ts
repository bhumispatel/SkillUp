import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Optimistic auth check: bounce visitors without a session cookie to sign-in before rendering.
 * Pages still verify the session on the server (see src/server/session.ts).
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const signIn = new URL("/sign-in", request.url);
  return NextResponse.redirect(signIn);
}

export const config = {
  matcher: ["/learn/:path*", "/lesson/:path*", "/settings/:path*", "/onboarding/:path*"],
};
