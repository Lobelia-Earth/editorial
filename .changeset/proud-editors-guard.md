---
"@isardsat/editorial-server": minor
---

Enforce the editor allowlist on the server. A valid Firebase token is no longer sufficient to write: the authenticated user must have an entry under `dbUsersPath` in the Realtime Database, the same allowlist the admin already checks in the browser. The server performs this read with the user's own ID token, so no service account is needed. Requests from authenticated-but-unlisted users now receive 403, and the lookup fails closed on any error. Note: automated API clients must now have an allowlist entry to use the write endpoints.
