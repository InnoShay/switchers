# The Atlas

A map of this project that you can explore or present. Open `index.html` in a browser; no network is needed.
Give `shareable.html` to outsiders.

- **Begin the tour** on the cover, then use the right and left arrow keys. `?` lists every key.
- **Explore the map:** scroll to zoom, drag to pan, click a plate, `Esc` to go out, `Cmd/Ctrl+K` to search.

## Commands

```bash
docs/diagrams/build.sh                                      # build, check, coverage, browser tests
python3 docs/diagrams/tools/atlas.py verify                 # after re-checking claims: record evidence hashes
uv run --no-project docs/diagrams/tools/export.py           # SVG, PNG, handbook.pdf, filmstrips
uv run --no-project docs/diagrams/tools/export.py --video   # the grand tour as MP4
```

The browser tools use an installed Google Chrome through Playwright, fetched by `uv` into its own cache.

## Where things live

| Path | Holds |
|---|---|
| `model/` | every fact, each with evidence (file and symbol) |
| `views/plates.json` | layout only |
| `stories/stories.json` | step-by-step tours |
| `src/` | design tokens, styles, engine, page shell |
| `AUDIT.md`, `CHECKLIST.md`, `SIGNATURE.md` | the audit, what is drawn, the look |

When evidence files change, the build marks the affected plates. Re-check them, then run `verify`.

## Staleness check for CI (proposed, not added)

`python3 docs/diagrams/tools/atlas.py check` fails on missing evidence, stale generated files or uncovered
inventory items. It needs the full git history (`fetch-depth: 0`).
