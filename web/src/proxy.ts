import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyToken } from "@/lib/auth";

export async function proxy(request: NextRequest) {
    const token = request.cookies.get("token")?.value;
    const { pathname } = request.nextUrl;

    if (pathname.startsWith("/api/")) {
        if (token) {
            try {
                await verifyToken(token);
                return NextResponse.next();
            } catch {
                // Invalid and expired tokens require the user to sign in again.
            }
        }

        return NextResponse.json(
            { success: false, message: "A valid session is required." },
            { status: 401 },
        );
    }

    // 1. Define pages accessible by anyone without signing in
    const isHomePage = pathname === "/";
    const isAuthPage = pathname.startsWith("/auth");
    const isPublicPage = isHomePage || isAuthPage;

    // 2. If trying to access ANY protected page without a token -> Redirect to signin
    if (!token && !isPublicPage) {
        return NextResponse.redirect(new URL("/auth/signin", request.url));
    }

    // 3. If already logged in and visiting signin/signup -> Redirect to workspaces
    if (token && isAuthPage) {
        return NextResponse.redirect(new URL("/workspaces", request.url));
    }

    return NextResponse.next();
}

// Match browser pages and the APIs called by the signed-in web app.
export const config = {
    matcher: [
        "/api/organizations/:path*",
        "/api/stream/:path*",
        "/api/tasks/:path*",
        "/api/task/:path*",
        "/api/user/:path*",
        "/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
    ],
};
