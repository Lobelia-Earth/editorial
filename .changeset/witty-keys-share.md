---
"@isardsat/editorial-common": minor
---

Add a shared `emailToKey` helper that derives an editor's Realtime Database key from their email. The server and the admin now use it instead of each repeating the same `.`/`@` replacement.
