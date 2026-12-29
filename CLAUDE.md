<!-- cos:start -->
## ContextOS (`.cos`) — Use First
- Before searching or reading multiple files, call `cos_context` (or check `.cos/wiki/README.md` and `context/README.md` if present).
- Before editing shared code, call `cos_blast_radius` to see callers and tests.
- Before refactoring old code, call `cos_why` to read intent notes and ADRs.
- Before finalizing changes, call `cos_verify_patch` on your unified diff.
- After making an important design choice, save a short note via `cos_save_decision`.
<!-- cos:end -->
