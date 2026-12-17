import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const secret = new TextEncoder().encode(
  process.env.secret_key || "default_fallback_secret"
);

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

export async function signInToken(
  payload: JWTPayload | Record<string, unknown>
) {
  return await new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(secret);
}

export async function verifyToken(token: string) {
  return await jwtVerify(token, secret);
}

/**
 * Extracts JWT token from Authorization Bearer header first, then from the httpOnly "token" cookie.
 */
export async function extractTokenFromRequest(
  req?: Request
): Promise<string | null> {
  if (req) {
    const authHeader = req.headers.get("authorization");
    if (authHeader && /^Bearer\s+/i.test(authHeader)) {
      const bearerToken = authHeader.replace(/^Bearer\s+/i, "").trim();
      if (bearerToken) return bearerToken;
    }
  }

  try {
    const cookieStore = await cookies();
    const cookieToken = cookieStore.get("token")?.value;
    if (cookieToken) return cookieToken;
  } catch {
    // cookies() unavailable outside request context
  }

  return null;
}

/**
 * Verifies the incoming request token (Bearer header or httpOnly cookie) and returns the authenticated user payload.
 */
export async function getAuthUser(req?: Request): Promise<AuthUser | null> {
  const token = await extractTokenFromRequest(req);
  if (!token) return null;

  try {
    const { payload } = await verifyToken(token);
    const id = typeof payload?.id === "string" ? payload.id.trim() : "";
    if (!id || id === "[object Object]") return null;

    return {
      id,
      name: typeof payload?.name === "string" ? payload.name : "",
      email: typeof payload?.email === "string" ? payload.email : "",
      role: typeof payload?.role === "string" ? payload.role : "employee",
    };
  } catch {
    return null;
  }
}

/**
 * Enforces authentication on API routes. Returns either `{ user }` or a `401` NextResponse.
 */
export async function requireAuth(
  req?: Request
): Promise<
  | { user: AuthUser; errorResponse?: never }
  | { user?: never; errorResponse: NextResponse }
> {
  const user = await getAuthUser(req);
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          message: "Unauthorized. Please sign in to continue.",
        },
        { status: 401 }
      ),
    };
  }
  return { user };
}
