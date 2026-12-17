---
"@isardsat/editorial-server": patch
---

Require authentication for `GET /environments/diff`. It returned unpublished preview content to anyone; it is only used by the admin, which already sends the editor's token.
