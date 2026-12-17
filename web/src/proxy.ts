import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyToken } from "@/lib/auth";

export async function proxy(request: NextRequest) {
    const token = request.cookies.get("token")?.value;
    const { pathname } = request.nextUrl;

    // 1. Define pages accessible by anyone without signing in
    const isHomePage = pathname === "/";
    const isAuthPage = pathname.startsWith("/auth");
    const isAuthEntryPage =
        pathname === "/auth/signin" || pathname === "/auth/signup";
    const isPublicPage = isHomePage || isAuthPage;

    // 2. Verify token signature and expiration
    let hasValidToken = false;
    if (token) {
        try {
            await verifyToken(token);
            hasValidToken = true;
        } catch {
            hasValidToken = false;
        }
    }

    // 3. If trying to access ANY protected page without a valid token -> Redirect to signin
    if (!hasValidToken && !isPublicPage) {
        const response = NextResponse.redirect(
            new URL("/auth/signin", request.url)
        );
        if (token) {
            response.cookies.delete("token");
        }
        return response;
    }

    // 4. If already logged in and visiting signin/signup -> Redirect to workspaces
    if (hasValidToken && isAuthEntryPage) {
        return NextResponse.redirect(new URL("/workspaces", request.url));
    }

    const response = NextResponse.next();
    if (token && !hasValidToken) {
        response.cookies.delete("token");
    }
    return response;
}

// Match all routes EXCEPT static assets, images, favicon, and API routes
export const config = {
    matcher: [
        "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    ],
};