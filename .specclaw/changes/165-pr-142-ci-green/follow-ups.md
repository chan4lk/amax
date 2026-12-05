# Follow-ups

Deferred by the review loop: minors and pre-existing findings.

- [minor B1] `apps/web/components/chat/Markdown.tsx:16` When `decodeURIComponent` throws on a segment, the fallback encodes the whole raw segment. Every valid escape in that segment then gets encoded twice, even though the comment says an escape the model wrote stays single. Fix: in the fallback, leave valid `%XX` sequences alone and encode only a stray `%` and the other characters. For example: `text.replace(/%(?![0-9A-Fa-f]{2})|[^A-Za-z0-9\-._~!$'()*,;:@%]/g, c => encodeURIComponent(c))`. (round 4) <!-- fp:45cca67d805f class:other -->
- [major B1] `apps/web/components/chat/Markdown.tsx:12` (final pass 5, left open at the five-pass cap) `piece()` decodes a whole segment, query part or hash in one call. One malformed escape makes it throw, and the fallback then encodes that piece's valid escapes a second time (`/people/Kasun%20Dias%` gives `Kasun%2520Dias%25`). Fix: decode each run of valid `%XX` on its own, encode a stray `%` as `%25`, and add the mixed case to the AC2 (165) table. <!-- class:other -->
