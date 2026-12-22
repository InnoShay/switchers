# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright==1.64.1"]
# ///
"""Exports into docs/diagrams/export/: SVG + PNG per view, handbook.pdf, filmstrips, and (with --video) the tour as MP4."""

import shutil, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "export"


def open_page(browser, **ctx):
    context = browser.new_context(viewport={"width": 1440, "height": 900}, **ctx)
    page = context.new_page()
    page.goto((ROOT / "index.html").as_uri())
    page.wait_for_selector("body[data-ready]")
    return context, page


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    if "--video" in sys.argv:
        context, page = open_page(browser, record_video_dir=str(OUT / "video"), record_video_size={"width": 1440, "height": 900})
        page.click("#tour")
        steps = page.evaluate("ATLAS.stories.find(s => s.id === 'tour').steps.length")
        for i in range(steps):
            page.wait_for_timeout(6000)
            page.keyboard.press("ArrowRight")
        video = page.video
        context.close()
        webm = Path(video.path())
        ffmpeg = shutil.which("ffmpeg")
        if ffmpeg:
            subprocess.run([ffmpeg, "-y", "-loglevel", "error", "-i", str(webm), "-pix_fmt", "yuv420p", str(OUT / "grand-tour.mp4")], check=True)
            webm.unlink()
            webm.parent.rmdir()
    else:
        for d in ("svg", "png", "filmstrips"):
            (OUT / d).mkdir(parents=True, exist_ok=True)
        if "--pdf" not in sys.argv:
            context, page = open_page(browser, reduced_motion="reduce")
            page.click("#explore")
            for pid in page.evaluate("ATLAS.plates.map(p => p.id)"):
                (OUT / f"svg/{pid}.svg").write_text(page.evaluate("id => atlas.exportSVG(id)", pid))
                page.evaluate("id => atlas.goPlate(id)", pid)
                page.screenshot(path=OUT / f"png/{pid}.png")
            for sid in page.evaluate("ATLAS.stories.map(s => s.id)"):
                page.evaluate("id => atlas.startStory(id, 0)", sid)
                page.keyboard.press("o")
                sheet = page.locator("#sheet")
                height = sheet.evaluate("e => e.scrollHeight")
                page.set_viewport_size({"width": 1440, "height": max(900, height)})
                page.screenshot(path=OUT / f"filmstrips/{sid}.png")
                page.set_viewport_size({"width": 1440, "height": 900})
                page.keyboard.press("Escape")
                page.evaluate("atlas.endStory()")
            context.close()
        context, page = open_page(browser, reduced_motion="reduce")
        page.evaluate("dispatchEvent(new Event('beforeprint'))")
        page.emulate_media(media="print")
        page.pdf(path=OUT / "handbook.pdf", prefer_css_page_size=True, print_background=True)
        context.close()
    browser.close()
print("exported to", OUT)
