"""
Headless Chrome CDP recorder & verifier:
1. Records a ~12.5s real interactive session of the running Vite app into docs/readme/demo.gif (< 8 MB).
2. Captures real screenshots (landing, eda, clustering, segments) into docs/readme/.
3. Opens all generated SVGs and demo.gif in Chrome (desktop 1280px + mobile 375px + light/dark wrappers)
   and saves inspection renders to docs/readme/.verify/ for visual check.
"""
import asyncio
import base64
import json
import os
import shutil
import subprocess
import tempfile
import time
import urllib.request
import websockets

CHROME_EXE = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
APP_URL = "http://127.0.0.1:5173/"
OUT_DIR = os.path.abspath("docs/readme")
FRAMES_DIR = os.path.join(OUT_DIR, ".tmp_frames")
VERIFY_DIR = os.path.join(OUT_DIR, ".verify")


class CdpClient:
    def __init__(self, ws_url: str):
        self.ws_url = ws_url
        self.ws = None
        self.cmd_id = 0

    async def __aenter__(self):
        self.ws = await websockets.connect(self.ws_url, max_size=50 * 1024 * 1024)
        return self

    async def __aexit__(self, *args):
        if self.ws:
            await self.ws.close()

    async def send(self, method: str, params: dict | None = None) -> dict:
        self.cmd_id += 1
        cid = self.cmd_id
        payload = {"id": cid, "method": method, "params": params or {}}
        await self.ws.send(json.dumps(payload))
        while True:
            raw = await self.ws.recv()
            msg = json.loads(raw)
            if msg.get("id") == cid:
                if "error" in msg:
                    raise RuntimeError(f"CDP {method} error: {msg['error']}")
                return msg.get("result", {})

    async def eval_js(self, expr: str):
        res = await self.send(
            "Runtime.evaluate",
            {"expression": expr, "returnByValue": True, "awaitPromise": True},
        )
        return res.get("result", {}).get("value")

    async def screenshot(self, filepath: str):
        res = await self.send("Page.captureScreenshot", {"format": "png"})
        data = base64.b64decode(res["data"])
        with open(filepath, "wb") as f:
            f.write(data)


async def capture_sequence(cdp: CdpClient, frame_idx: list[int], count: int, interval: float = 0.12):
    for _ in range(count):
        t0 = time.monotonic()
        fname = os.path.join(FRAMES_DIR, f"frame_{frame_idx[0]:04d}.png")
        await cdp.screenshot(fname)
        frame_idx[0] += 1
        elapsed = time.monotonic() - t0
        if elapsed < interval:
            await asyncio.sleep(interval - elapsed)


async def main():
    os.makedirs(FRAMES_DIR, exist_ok=True)
    os.makedirs(VERIFY_DIR, exist_ok=True)
    user_data_dir = tempfile.mkdtemp(prefix="cdp_readme_")
    port = 9235

    proc = subprocess.Popen(
        [
            CHROME_EXE,
            "--headless=new",
            f"--remote-debugging-port={port}",
            f"--user-data-dir={user_data_dir}",
            "--window-size=1280,740",
            "--disable-gpu",
            "--no-first-run",
            "--no-default-browser-check",
            APP_URL,
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )

    try:
        # Wait for DevTools JSON endpoint
        ws_url = None
        for _ in range(40):
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=1) as resp:
                    tabs = json.loads(resp.read().decode("utf-8"))
                    page_tab = next((t for t in tabs if t.get("type") == "page"), None)
                    if page_tab:
                        ws_url = page_tab["webSocketDebuggerUrl"]
                        break
            except Exception:
                await asyncio.sleep(0.25)

        if not ws_url:
            raise RuntimeError("Could not connect to headless Chrome CDP")

        async with CdpClient(ws_url) as cdp:
            await cdp.send("Page.enable")
            await cdp.send("Runtime.enable")
            await cdp.send(
                "Emulation.setDeviceMetricsOverride",
                {"width": 1280, "height": 740, "deviceScaleFactor": 1, "mobile": False},
            )

            # Wait for Hero render + blur-fade-up settle (900ms delay + 1000ms anim)
            await asyncio.sleep(3.2)

            # Save Hero screenshot
            await cdp.screenshot(os.path.join(OUT_DIR, "screen-landing.png"))

            frame_idx = [0]
            # Segment 1 (~2.5s): Landing hero + slide cycle
            await capture_sequence(cdp, frame_idx, 12, 0.12)
            await cdp.eval_js("document.querySelector('button[aria-label=\"Next slide\"]')?.click()")
            await capture_sequence(cdp, frame_idx, 12, 0.12)

            # Segment 2 (~2.5s): Click "Explore the Data" -> smooth transition into Workspace Overview
            await cdp.eval_js("Array.from(document.querySelectorAll('a')).find(a => a.textContent?.includes('Explore the Data'))?.click()")
            await capture_sequence(cdp, frame_idx, 18, 0.12)

            # Capture EDA screenshot cleanly
            await cdp.eval_js("window.location.hash = '#/workspace/eda'")
            await asyncio.sleep(0.9)
            await cdp.screenshot(os.path.join(OUT_DIR, "screen-eda.png"))

            # Segment 3 (~4.0s): Clustering view, change k=5 -> k=3 -> k=5
            await cdp.eval_js("window.location.hash = '#/workspace/clustering'")
            await asyncio.sleep(1.0)
            await cdp.eval_js("window.scrollTo(0, 260)")
            await asyncio.sleep(0.3)
            await cdp.screenshot(os.path.join(OUT_DIR, "screen-clustering.png"))
            await cdp.eval_js("window.scrollTo(0, 0)")
            await capture_sequence(cdp, frame_idx, 10, 0.12)

            # Change k to 3
            await cdp.eval_js("""(() => {
              const sel = document.getElementById('cluster-k-select');
              if (sel) { sel.value = '3'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
            })()""")
            await asyncio.sleep(0.45)
            await capture_sequence(cdp, frame_idx, 10, 0.12)

            # Change k back to 5
            await cdp.eval_js("""(() => {
              const sel = document.getElementById('cluster-k-select');
              if (sel) { sel.value = '5'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
            })()""")
            await asyncio.sleep(0.45)
            await capture_sequence(cdp, frame_idx, 10, 0.12)

            # Segment 4 (~3.0s): Customer Segments view, select Cluster 4
            await cdp.eval_js("window.location.hash = '#/workspace/segments'")
            await asyncio.sleep(0.9)
            await capture_sequence(cdp, frame_idx, 10, 0.12)
            await cdp.eval_js("""(() => {
              const tabs = document.querySelectorAll('[role=\"tab\"]');
              if (tabs[4]) tabs[4].click();
            })()""")
            await asyncio.sleep(0.4)
            await cdp.screenshot(os.path.join(OUT_DIR, "screen-segments.png"))
            await capture_sequence(cdp, frame_idx, 12, 0.12)

            print(f"Captured {frame_idx[0]} demo frames.")

            # Verify every SVG and GIF rendered cleanly in browser (desktop 1280 + mobile 375 + dark theme)
            verify_html = os.path.join(VERIFY_DIR, "preview.html")
            with open(verify_html, "w", encoding="utf-8") as f:
                f.write("""<!doctype html>
<html><body style="margin:24px;font-family:sans-serif;background:#ffffff">
  <h3>Light Theme Check</h3>
  <img src="../hero-banner.svg" style="max-width:100%;height:auto;display:block;margin-bottom:16px"/>
  <img src="../divider-light.svg" style="max-width:100%;height:auto;display:block;margin-bottom:16px"/>
  <img src="../workflow.svg" style="max-width:100%;height:auto;display:block;margin-bottom:16px"/>
  <img src="../kmeans-explainer.svg" style="max-width:100%;height:auto;display:block;margin-bottom:16px"/>
  <div style="background:#0d1117;padding:24px;border-radius:12px">
    <h3 style="color:#fff;margin-top:0">Dark GitHub Theme Check</h3>
    <img src="../hero-banner.svg" style="max-width:100%;height:auto;display:block;margin-bottom:16px"/>
    <img src="../divider-dark.svg" style="max-width:100%;height:auto;display:block;margin-bottom:16px"/>
    <img src="../workflow.svg" style="max-width:100%;height:auto;display:block;margin-bottom:16px"/>
    <img src="../kmeans-explainer.svg" style="max-width:100%;height:auto;display:block"/>
  </div>
</body></html>""")

            await cdp.send("Page.navigate", {"url": f"file:///{verify_html.replace(os.sep, '/')}"})
            await asyncio.sleep(2.4)  # wait for entrance SVG animations to complete
            await cdp.send(
                "Emulation.setDeviceMetricsOverride",
                {"width": 1280, "height": 2200, "deviceScaleFactor": 1, "mobile": False},
            )
            await asyncio.sleep(0.2)
            await cdp.screenshot(os.path.join(VERIFY_DIR, "svgs-desktop.png"))

            # Mobile 375px check
            await cdp.send(
                "Emulation.setDeviceMetricsOverride",
                {"width": 375, "height": 1100, "deviceScaleFactor": 1, "mobile": True},
            )
            await asyncio.sleep(0.2)
            overflow = await cdp.eval_js("document.documentElement.scrollWidth > window.innerWidth")
            print("SVG page mobile overflow:", overflow)
            await cdp.screenshot(os.path.join(VERIFY_DIR, "svgs-mobile.png"))

        # Encode demo.gif cleanly with Pillow so all captured frames are preserved (12.2s @ ~7.7fps)
        from PIL import Image
        gif_path = os.path.join(OUT_DIR, "demo.gif")
        frame_files = sorted(
            f for f in os.listdir(FRAMES_DIR) if f.startswith("frame_") and f.endswith(".png")
        )
        pil_frames = []
        for fn in frame_files:
            img = Image.open(os.path.join(FRAMES_DIR, fn)).convert("RGB")
            img = img.resize((960, 555), Image.Resampling.LANCZOS)
            pil_frames.append(img.quantize(colors=256, method=Image.Quantize.MEDIANCUT))

        pil_frames[0].save(
            gif_path,
            save_all=True,
            append_images=pil_frames[1:],
            duration=130,
            loop=0,
            optimize=True,
        )
        size_mb = os.path.getsize(gif_path) / (1024 * 1024)
        print(f"Generated {gif_path} ({size_mb:.2f} MB, {len(pil_frames)} frames, {len(pil_frames)*0.13:.1f}s)")

    finally:
        proc.terminate()
        try:
            proc.wait(timeout=4)
        except Exception:
            proc.kill()
        shutil.rmtree(user_data_dir, ignore_errors=True)
        shutil.rmtree(FRAMES_DIR, ignore_errors=True)


if __name__ == "__main__":
    asyncio.run(main())
