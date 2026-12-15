---
"@isardsat/editorial-server": patch
---

Fix the admin favicon. The server now serves real files from the admin build (such as `favicon.ico`) before falling back to the admin page, instead of returning the page for every `/admin/*` request.
