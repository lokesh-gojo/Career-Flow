import { NextResponse, type NextRequest } from "next/server";

// Page-level redirect only: API routes verify the signed cookie themselves.
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (pathname === "/recruiter/login") return NextResponse.next();
  if (!request.cookies.get("cf_recruiter")?.value) {
    const url = request.nextUrl.clone();
    url.pathname = "/recruiter/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/recruiter/:path*"],
};
