"""Developer-only Chromium rendering control. Synthetic bytes, real pinned CSS, no extension."""

from pathlib import Path
import argparse, hashlib, json, io
from PIL import Image
from photos import PIN, ASSETS, inventory
import vision


def run(folder):
    from playwright.sync_api import sync_playwright

    for f in PIN["core"]:
        if hashlib.sha256((folder / f["path"]).read_bytes()).hexdigest() != f["sha256"]:
            raise ValueError("ASSET_CHANGED")
    data = json.loads((folder / "inventory.json").read_bytes())
    rows = inventory(data)
    first = rows[0]
    gray = io.BytesIO()
    Image.new("RGB", (first["width"], first["height"]), "gray").save(gray, "PNG")

    def respond(r):
        url = r.request.url.split("?")[0]
        if url.endswith((".webp", ".jpg", ".png")):
            return r.fulfill(body=gray.getvalue(), content_type="image/png")
        f = folder / (url.split("site.test/")[-1] or "index.html")
        if f.is_file() and f.resolve().is_relative_to(folder.resolve()):
            return r.fulfill(path=f)
        r.abort()

    outcomes = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/usr/bin/chromium")
        for scale in (1, 1.25, 0.8):
            page = browser.new_page(
                viewport={"width": 1320, "height": 835}, device_scale_factor=scale
            )
            page.route("**/*", respond)
            page.goto("https://site.test/")
            page.get_by_text("Machine Vision").click()
            card = page.locator(".card button").first
            card.wait_for()
            page.locator(".vision-thumbnail[data-ready=true]").first.wait_for()
            rect = card.bounding_box()
            x, y, w, h = [rect[k] for k in ("x", "y", "width", "height")]
            frame = lambda: Image.open(io.BytesIO(page.screenshot())).convert("RGB")
            card_geometry = vision.catalog(
                frame(), [round(n * scale) for n in (x, y, x + w, y + h)]
            )
            card.click()
            page.wait_for_function("document.title.includes('READY')")
            original = vision.expanded(
                frame(), first, vision.parse(page.title()), 1, 1040
            )
            page.keyboard.press("ArrowRight")
            page.wait_for_function("document.title.includes('2/1040 | READY')")
            assert vision.parse(page.title()).fixture == rows[1]["id"]
            page.keyboard.press("Escape")
            assert vision.parse(page.title()).state == "CATALOG"
            outcomes.append(
                dict(
                    scale=scale,
                    card=card_geometry,
                    expanded=original,
                    arrow=True,
                    escape=True,
                )
            )
            page.close()
        browser.close()
    return dict(
        tier="controlled Chromium, synthetic pixels, pinned layout", outcomes=outcomes
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("dist", type=Path)
    print(json.dumps(run(p.parse_args().dist)))
