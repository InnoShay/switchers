# Atlas progress

## Done
- M1 to M5 built: audit, model, plates, stories, engine, lenses, impact, trace, speaker view, exports, keep-alive.
- Verification: build, coverage and browser tests (three window sizes); truth review; hostile review; blind tests
  (four rounds scored 13, 11, 12 and 14 of 15; misses fixed after each).

## Known gaps
- Story diagram text is about 14px at 1280x720 (brief asks 16px).
- Table and small state plates leave much of the plate empty.
- Trace and Tests lenses are coarse (tests = some test file imports the module).
- Ride-the-request camera, animated time-lapse and most bespoke plate animations are not built.

## Decisions
- Accent is the product blue, softened; hand-placed layout; no runtime libraries.
- `docs/diagrams/ruff.toml` keeps the Atlas's lint rules apart from the product's.

## Open questions for the owners
- Are the F-findings in AUDIT.md wanted as tickets?
- Should the CI staleness check be added?
