import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "ts_session";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/files",
  "/folders",
  "/telegram",
  "/projects",
  "/api-management",
  "/api-docs",
  "/analytics",
  "/logs",
  "/settings",
  "/profile",
  "/admin",
];

/**
 * Edge middleware can only see whether the session cookie exists; the cookie
 * signature is verified on every server render and route handler.
 */
export async function updateSession(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const hasSession = Boolean(request.cookies.get(SESSION_COOKIE)?.value);
  const isProtected = PROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));

  if (!hasSession && isProtected) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(path)}`;
    return NextResponse.redirect(url);
  }

  if (hasSession && (path === "/login" || path === "/register")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return NextResponse.next({ request });
}
