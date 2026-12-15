---
"@isardsat/editorial-server": patch
---

Prevent path traversal in file uploads. The upload handler no longer trusts the multipart filename or target path: it strips directory components from the filename, rejects empty or dot names, and verifies both the target directory and each written file stay within the public files directory. This closes an authenticated path that could overwrite files the server imports and executes.
