# Follow-ups

Deferred by the review loop: minors and pre-existing findings.

- [minor B3] `scripts/check-module-standard.mjs:8` [design] The default root comes from `new URL(".", import.meta.url).pathname`. On Windows that gives a `/C:/...` path with spaces percent-encoded, so `modules/` isn't found. Change 213's own Problem section says the script then checks 0 modules, which is how the missing `review_covered_by` retention entry went unnoticed. This diff adds the entry but leaves the cause in place. As a follow-up, use `fileURLToPath(import.meta.url)` (the file already uses it at line 160) and fail when no module is found. I read the code but did not run the script. (round 1) <!-- fp:3c5af7231a94 class:other -->
