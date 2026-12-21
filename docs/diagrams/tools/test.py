# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright==1.64.1"]
# ///
"""Browser checks for the Atlas. uv run --no-project docs/diagrams/tools/test.py [--shots DIR]"""

import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None

LAYOUT = r"""(id) => {
  const g = atlas.byId[id].g, out = [];
  const box = n => { const b = n.getBBox(); return {x: b.x, y: b.y, w: b.width, h: b.height}; };
  const hit = (a, b, pad = 1) => a.x < b.x + b.w - pad && b.x < a.x + a.w - pad && a.y < b.y + b.h - pad && b.y < a.y + a.h - pad;
  const nodes = [...g.querySelectorAll('.node[data-id]:not(.mrow)')].map(n => ({id: n.dataset.id, ...box(n.querySelector('.shape'))}));
  const panels = [...g.querySelectorAll('.panel .device')].map(n => ({id: 'panel', ...box(n)}));
  const labels = [...g.querySelectorAll('.edge text.lbl')].map(t => ({id: t.textContent, ...box(t)}));
  const solid = nodes.concat(panels);
  solid.forEach((a, i) => solid.slice(i + 1).forEach(b => hit(a, b) && out.push(`boxes overlap: ${a.id} / ${b.id}`)));
  labels.forEach((l, i) => {
    solid.forEach(n => hit(l, n) && out.push(`label "${l.id}" over ${n.id}`));
    labels.slice(i + 1).forEach(m => hit(l, m) && out.push(`labels overlap "${l.id}" / "${m.id}"`));
  });
  g.querySelectorAll('.edge').forEach(e => {
    const p = e.querySelector('path.r'), len = p.getTotalLength(), bad = new Set();
    for (let d = 0; d <= len; d += 4) {
      const q = p.getPointAtLength(d), inside = r => q.x > r.x + 3 && q.x < r.x + r.w - 3 && q.y > r.y + 3 && q.y < r.y + r.h - 3;
      nodes.forEach(n => n.id !== e.dataset.from && n.id !== e.dataset.to && inside(n) && bad.add(`line ${e.dataset.id} through box ${n.id}`));
      labels.forEach(l => inside(l) && bad.add(`line ${e.dataset.id} through label "${l.id}"`));
    }
    out.push(...bad);
  });
  g.querySelectorAll('.node[data-id]:not(.mrow)').forEach(n => {
    const s = box(n.querySelector('.shape'));
    n.querySelectorAll('text:not(.lens)').forEach(t => { const b = box(t); if (b.x < s.x - 1 || b.x + b.w > s.x + s.w + 1 || b.y + b.h > s.y + s.h + 3 || b.y < s.y - 3) out.push(`text "${t.textContent}" leaves box ${n.dataset.id}`); });
  });
  const texts = [...g.querySelectorAll('.body text, .legend text')];
  const k = atlas.byId[id].g.getScreenCTM().a;
  for (const t of texts) {
    const b = box(t);
    if (b.x < -1 || b.x + b.w > 1601 || b.y + b.h > 901) out.push(`text leaves plate: "${t.textContent}"`);
    if (parseFloat(getComputedStyle(t).fontSize) * k < 11) out.push(`text under 11px: "${t.textContent}"`);
  }
  const cells = [...g.querySelectorAll('.cell, .row')].map(t => ({id: t.textContent, ...box(t)}));
  cells.forEach((a, i) => cells.slice(i + 1).forEach(b => hit(a, b, 2) && out.push(`text overlap "${a.id}" / "${b.id}"`)));
  const msgs = [...g.querySelectorAll('.panel')];
  msgs.forEach(p => { const d = box(p.querySelector('.device')), a = box(p); if (a.y + a.h > d.y + d.h + 2) out.push('panel content overflows'); });
  return [...new Set(out)];
}"""


def main():
    problems = []
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome")
        for name, (vw, vh) in [(n, v) for n in ("index.html", "shareable.html") for v in ((1440, 900), (1280, 720), (1920, 1080))]:
            page = b.new_page(viewport={"width": vw, "height": vh}, reduced_motion="reduce")
            logs, net = [], []
            page.on("console", lambda m: m.type == "error" and logs.append(m.text))
            page.on("pageerror", lambda e: logs.append(str(e)))
            page.on("request", lambda r: r.url.startswith("http") and net.append(r.url))
            page.goto((ROOT / name).as_uri())
            page.wait_for_selector("body[data-ready]", timeout=10000)
            load = page.evaluate("performance.now()")
            if load > 2000:
                problems.append(f"{name}: ready after {load:.0f} ms")
            plates = page.evaluate("ATLAS.plates.map(p => p.id)")
            stories = page.evaluate("ATLAS.stories.map(s => [s.id, s.steps.length])")
            if SHOTS:
                SHOTS.mkdir(parents=True, exist_ok=True)
                page.screenshot(path=SHOTS / f"{name[0]}-cover.png")
            page.evaluate("document.querySelector('#explore').click()")
            if SHOTS:
                page.screenshot(path=SHOTS / f"{name[0]}-map.png")
            for p in plates:
                page.evaluate("id => atlas.goPlate(id)", p)
                problems += [f"{name}@{vw} {p}: {x}" for x in page.evaluate(LAYOUT, p)]
                if SHOTS and name == "index.html" and vw == 1440:
                    page.screenshot(path=SHOTS / f"p-{p}.png")
            for sid, n in stories:
                page.evaluate("id => atlas.startStory(id, 0)", sid)
                fwd = []
                for i in range(n):
                    page.evaluate("i => atlas.showStep(i)", i)
                    fwd.append(page.evaluate("atlas.stateOf()") if page.evaluate("!!atlas.S.plate") else "card")
                    if SHOTS and name == "index.html" and sid == "tour" and vw == 1440:
                        page.screenshot(path=SHOTS / f"tour-{i:02d}.png")
                for i in range(n - 2, -1, -1):
                    page.keyboard.press("ArrowLeft")
                    now = page.evaluate("atlas.stateOf()") if page.evaluate("!!atlas.S.plate") else "card"
                    if now != fwd[i] and page.evaluate("document.querySelector('#card').hidden"):
                        problems.append(f"{name} story {sid} step {i}: differs going backwards")
                page.evaluate("atlas.endStory()")
            problems += [f"{name} console: {x}" for x in logs] + [f"{name} network: {x}" for x in net]
            page.close()
        b.close()
    print("\n".join(problems[:150]) or "no problems")
    print(f"{len(problems)} problems")
    sys.exit(bool(problems))


main()
