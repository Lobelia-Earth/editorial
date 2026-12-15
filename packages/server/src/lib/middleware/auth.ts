import { emailToKey } from "@isardsat/editorial-common";
import type { Context, Next } from "hono";
import { createMiddleware } from "hono/factory";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

export interface AuthUser {
  id: string;
  name: string | null;
}

/**
 * The parts of the Firebase config the auth middleware needs. A superset
 * (such as the full `config.firebase`) is accepted.
 */
export interface FirebaseAuthConfig {
  projectId: string;
  databaseURL: string;
  dbUsersPath: string;
}

declare module "hono" {
  interface ContextVariableMap {
    /** The user of the verified token, set by `firebaseAuth` */
    user: AuthUser;
  }
}

/** Reads the user from a verified Firebase token */
export function getTokenUser(payload: JWTPayload): AuthUser {
  const name =
    typeof payload.name === "string"
      ? payload.name
      : typeof payload.email === "string"
        ? payload.email
        : null;

  return { id: payload.sub ?? "", name };
}

/**
 * Checks the editor allowlist the admin maintains in the Realtime Database.
 * The user's own ID token authorizes the read, so the database rules only need
 * to let a signed-in user read their own entry (which they already do, since
 * the admin performs this same read in the browser). No service account is
 * required.
 *
 * Fails closed: any missing data, non-OK response or network error denies
 * access rather than granting it.
 */
export async function isAuthorizedEditor(
  email: string | undefined,
  idToken: string,
  config: Pick<FirebaseAuthConfig, "databaseURL" | "dbUsersPath">,
): Promise<boolean> {
  if (!email) return false;

  const base = config.databaseURL.replace(/\/+$/, "");
  const emailKey = emailToKey(email);
  const url = `${base}/${config.dbUsersPath}/${emailKey}.json?auth=${encodeURIComponent(
    idToken,
  )}`;

  const response = await fetch(url);
  if (!response.ok) return false;

  // The Realtime Database returns the stored value, or `null` when the entry
  // doesn't exist. Any non-null value means the user is a known editor.
  const editor = await response.json();
  return editor !== null && editor !== undefined;
}

/**
 * Google public keys for Firebase token verification
 */
const JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

/**
 * Middleware to verify Firebase ID tokens without firebase-admin, then confirm
 * the user is on the editor allowlist. A valid token is not enough: the user
 * must have an entry under `dbUsersPath`, just like the admin requires at login.
 *
 * See https://firebase.google.com/docs/auth/admin/verify-id-tokens#verify_id_tokens_using_a_third-party_jwt_library
 * https://stackoverflow.com/questions/55594930/getting-jwks-for-firebase-in-rfc7517-format
 * Requires projectId (public, not secret).
 */
export const firebaseAuth = (config?: FirebaseAuthConfig) =>
  createMiddleware(async (c: Context, next: Next) => {
    const projectId = config?.projectId ?? "";
    const authHeader = c.req.header("Authorization");

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return c.json(
        { error: "Unauthorized: Missing or invalid authorization header" },
        401,
      );
    }

    const idToken = authHeader.replace("Bearer ", "");

    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(idToken, JWKS, {
        issuer: `https://securetoken.google.com/${projectId}`,
        audience: projectId,
      }));

      if (!payload || typeof payload !== "object") {
        throw new Error("Invalid token payload");
      }
    } catch (error) {
      console.error("Firebase auth error:", error);
      return c.json({ error: "Unauthorized: Invalid token" }, 401);
    }

    // The token is valid; now check that the user is an authorized editor.
    const email =
      typeof payload.email === "string" ? payload.email : undefined;

    let authorized = false;
    try {
      authorized = config
        ? await isAuthorizedEditor(email, idToken, config)
        : false;
    } catch (error) {
      console.error("Editor authorization error:", error);
      authorized = false;
    }

    if (!authorized) {
      return c.json({ error: "Forbidden: Not an authorized editor" }, 403);
    }

    c.set("user", getTokenUser(payload));

    await next();
  });
