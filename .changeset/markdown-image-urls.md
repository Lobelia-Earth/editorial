---
"@isardsat/editorial-server": patch
---

Resolve relative image URLs in markdown fields, including markdown fields inside blocks. Markdown images (`![alt](path)`) and inline `<img src="path">` tags now get the files origin, the same as uploaded file fields, so images inserted with the rich text editor load on the website. Absolute, root-relative and anchor URLs and normal links are left unchanged, and the stored content keeps its relative paths.
