/**
 * The admin stores each editor under `dbUsersPath/<emailKey>` in the Realtime
 * Database. The key is the email with `.` and `@` replaced by `_`, since those
 * characters aren't allowed in Realtime Database keys. Both the admin (when it
 * reads the allowlist in the browser) and the server (when it enforces it) must
 * derive the key the same way.
 */
export function emailToKey(email: string): string {
  return email.replace(/[.@]/g, "_");
}
