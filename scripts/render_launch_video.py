import os
import subprocess
import tempfile
import shutil
import base64
import imageio_ffmpeg
from playwright.sync_api import sync_playwright

ROOT = r"C:\Users\hbib6\.gemini\antigravity\scratch\mijote"
SHOTS = os.path.join(ROOT, "docs", "screenshots")
AVATARS = os.path.join(ROOT, "public", "assets", "avatars")
MUSIC = r"C:\Users\hbib6\Music\Day & Night.mp3"
OUT_DIR = os.path.join(ROOT, "media")
os.makedirs(OUT_DIR, exist_ok=True)
OUT_MP4 = os.path.join(OUT_DIR, "mijote-launch-video.mp4")

FPS = 30
DURATION = 28.0
TOTAL_FRAMES = int(FPS * DURATION)
AUDIO_START = 56.0  # Best rhythmic cozy segment from RMS energy analysis


def b64_img(path):
    ext = os.path.splitext(path)[1].lower().lstrip(".")
    mime = "image/jpeg" if ext in ("jpg", "jpeg") else "image/png"
    with open(path, "rb") as f:
        return f"data:{mime};base64,{base64.b64encode(f.read()).decode('ascii')}"


imgs = {
    "cuisine": b64_img(os.path.join(SHOTS, "01-cuisine.png")),
    "frigo": b64_img(os.path.join(SHOTS, "02-frigo.png")),
    "placard": b64_img(os.path.join(SHOTS, "03-placard.png")),
    "recettes": b64_img(os.path.join(SHOTS, "04-recettes.png")),
    "detail": b64_img(os.path.join(SHOTS, "05-recette-detail.png")),
    "courses": b64_img(os.path.join(SHOTS, "06-courses.png")),
    "ticket": b64_img(os.path.join(SHOTS, "07-ticket.png")),
}

avatar_files = [
    "clara.jpg",
    "amina.jpg",
    "moussa.jpg",
    "sofia.jpg",
    "kenji.jpg",
    "mei.jpg",
    "nadia.jpg",
    "mateo.jpg",
]
avatar_b64 = [b64_img(os.path.join(AVATARS, f)) for f in avatar_files]

HTML = f"""<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;700;800&display=swap" rel="stylesheet">
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    width: 1920px; height: 1080px; overflow: hidden;
    font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
    background: #EEF7F2; color: #151515;
    position: relative;
  }}
  .scene {{
    position: absolute; inset: 0;
    display: flex; align-items: center; justify-content: center;
    opacity: 0; pointer-events: none;
  }}
  .pill {{
    display: inline-flex; align-items: center; gap: 10px;
    padding: 12px 26px; border-radius: 9999px;
    font-weight: 700; font-size: 22px;
    box-shadow: 0 12px 32px rgba(21,21,21,0.10);
  }}
  .frame-card {{
    width: 1460px; height: 860px; border-radius: 36px;
    overflow: hidden; background: #fff;
    box-shadow: 0 36px 90px rgba(28, 22, 18, 0.18);
    border: 8px solid rgba(255,255,255,0.85);
    position: relative;
  }}
  .frame-card img {{
    width: 100%; height: 100%; object-fit: cover; display: block;
  }}
  .caption-bar {{
    position: absolute; bottom: 48px; left: 50%; transform: translateX(-50%);
    background: rgba(255,255,255,0.95); backdrop-filter: blur(12px);
    padding: 16px 34px; border-radius: 9999px;
    box-shadow: 0 18px 40px rgba(0,0,0,0.14);
    font-size: 26px; font-weight: 800; color: #151515;
    white-space: nowrap;
  }}
</style>
</head>
<body>
  <!-- Soft ambient blobs -->
  <div id="blob1" style="position:absolute; width:640px; height:640px; border-radius:50%; background:#FBD160; opacity:0.22; filter:blur(80px); top:-140px; left:-120px;"></div>
  <div id="blob2" style="position:absolute; width:720px; height:720px; border-radius:50%; background:#938EC8; opacity:0.18; filter:blur(90px); bottom:-200px; right:-140px;"></div>

  <!-- SCENE 1: Kinetic Brand Intro (0 - 4.2s) -->
  <div id="s1" class="scene" style="flex-direction:column; gap:26px;">
    <div id="s1-badge" class="pill" style="background:#FFFFFF; color:#151515;">
      <span style="width:12px; height:12px; border-radius:50%; background:#84A25E;"></span>
      Cuisine interactive · IA utile · Local-first
    </div>
    <h1 id="s1-title" style="font-size:132px; font-weight:800; letter-spacing:-0.04em; line-height:1;">mijoté</h1>
    <p id="s1-sub" style="font-size:36px; font-weight:600; color:#66615B;">Votre cuisine, vivante. Vos recettes, sans gaspillage.</p>
    <div id="s1-pills" style="display:flex; gap:14px; margin-top:14px;">
      <span class="pill" style="background:#FBD160;">Frigo &amp; Placards</span>
      <span class="pill" style="background:#938EC8; color:#fff;">Dates limites J-2</span>
      <span class="pill" style="background:#F4A08E;">Recettes adaptées</span>
    </div>
  </div>

  <!-- SCENE 2: Interactive Kitchen Diorama (4.2 - 9.2s) -->
  <div id="s2" class="scene">
    <div id="s2-card" class="frame-card">
      <img id="s2-img" src="{imgs['cuisine']}" />
    </div>
    <div id="s2-cap" class="caption-bar">Ouvrez vos placards et votre frigo d’un geste</div>
  </div>

  <!-- SCENE 3: Fridge & Cupboard (9.2 - 14.5s) -->
  <div id="s3" class="scene" style="gap:34px; padding:0 90px;">
    <div id="s3-left" class="frame-card" style="width:780px; height:520px; transform:rotate(-1.2deg);">
      <img src="{imgs['frigo']}" />
    </div>
    <div id="s3-right" class="frame-card" style="width:780px; height:520px; transform:rotate(1.2deg);">
      <img src="{imgs['placard']}" />
    </div>
    <div id="s3-cap" class="caption-bar">Suivi réel des paquets entamés &amp; dates limites</div>
  </div>

  <!-- SCENE 4: On mange quoi ? + Split Recipe (14.5 - 19.8s) -->
  <div id="s4" class="scene">
    <div id="s4-a" class="frame-card" style="position:absolute; width:1280px; height:760px;">
      <img src="{imgs['recettes']}" />
    </div>
    <div id="s4-b" class="frame-card" style="position:absolute; width:1280px; height:760px;">
      <img src="{imgs['detail']}" />
    </div>
    <div id="s4-cap" class="caption-bar">L’IA propose et explique selon votre stock réel</div>
  </div>

  <!-- SCENE 5: Shopping + Receipt OCR + Open Food Facts (19.8 - 24.2s) -->
  <div id="s5" class="scene" style="gap:34px; padding:0 90px;">
    <div id="s5-left" class="frame-card" style="width:780px; height:520px;">
      <img src="{imgs['courses']}" />
    </div>
    <div id="s5-right" class="frame-card" style="width:780px; height:520px;">
      <img src="{imgs['ticket']}" />
    </div>
    <div id="s5-cap" class="caption-bar">Courses rangées en 1 clic · Open Food Facts vérifié</div>
  </div>

  <!-- SCENE 6: Inclusive Avatars + Open Source Outro (24.2 - 28.0s) -->
  <div id="s6" class="scene" style="flex-direction:column; gap:28px; background:#FAF4EC;">
    <div id="s6-avatars" style="display:flex; gap:18px; align-items:center;">
      {''.join(f'<img src="{a}" style="width:88px; height:88px; border-radius:50%; object-fit:cover; border:4px solid #fff; box-shadow:0 10px 24px rgba(0,0,0,0.12);" />' for a in avatar_b64)}
    </div>
    <h2 style="font-size:112px; font-weight:800; letter-spacing:-0.04em; line-height:1;">mijoté</h2>
    <p style="font-size:30px; font-weight:700; color:#66615B;">React 19 · TypeScript · SQLite · Open Food Facts · MIT</p>
    <div class="pill" style="background:#151515; color:#fff; font-size:24px; padding:16px 38px;">
      Open Source · Prêt pour votre cuisine
    </div>
  </div>

<script>
  const clamp = (v, a=0, b=1) => Math.max(a, Math.min(b, v));
  const easeOut = t => 1 - Math.pow(1 - clamp(t), 3);
  const easeInOut = t => t < 0.5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2;

  window.renderAt = function(t) {{
    // Ambient blobs
    document.getElementById('blob1').style.transform = `translate(${{Math.sin(t*0.5)*30}}px, ${{Math.cos(t*0.4)*25}}px)`;
    document.getElementById('blob2').style.transform = `translate(${{Math.cos(t*0.45)*35}}px, ${{Math.sin(t*0.35)*30}}px)`;

    const scenes = ['s1','s2','s3','s4','s5','s6'];
    scenes.forEach(id => document.getElementById(id).style.opacity = '0');

    if (t < 4.2) {{
      const p = easeOut(t / 0.8);
      const fadeOut = t > 3.6 ? 1 - (t - 3.6) / 0.6 : 1;
      const s1 = document.getElementById('s1');
      s1.style.opacity = String(clamp(p) * clamp(fadeOut));
      s1.style.transform = `translateY(${{(1 - p) * 28}}px) scale(${{0.96 + p * 0.04}})`;
      document.getElementById('s1-pills').style.transform = `translateY(${{(1 - easeOut((t-0.4)/0.8))*24}}px)`;
    }} else if (t < 9.2) {{
      const local = t - 4.2;
      const p = easeOut(local / 0.7);
      const fadeOut = local > 4.4 ? 1 - (local - 4.4) / 0.6 : 1;
      const s2 = document.getElementById('s2');
      s2.style.opacity = String(clamp(p) * clamp(fadeOut));
      const zoom = 1.0 + easeInOut(local / 5.0) * 0.14;
      document.getElementById('s2-img').style.transformOrigin = '30% 48%';
      document.getElementById('s2-img').style.transform = `scale(${{zoom}})`;
      document.getElementById('s2-card').style.transform = `scale(${{0.94 + p * 0.06}})`;
    }} else if (t < 14.5) {{
      const local = t - 9.2;
      const p = easeOut(local / 0.7);
      const fadeOut = local > 4.7 ? 1 - (local - 4.7) / 0.6 : 1;
      const s3 = document.getElementById('s3');
      s3.style.opacity = String(clamp(p) * clamp(fadeOut));
      document.getElementById('s3-left').style.transform = `translateY(${{(1-p)*40}}px) rotate(-1.2deg)`;
      document.getElementById('s3-right').style.transform = `translateY(${{(1-easeOut((local-0.2)/0.7))*55}}px) rotate(1.2deg)`;
    }} else if (t < 19.8) {{
      const local = t - 14.5;
      const p = easeOut(local / 0.6);
      const fadeOut = local > 4.7 ? 1 - (local - 4.7) / 0.6 : 1;
      const s4 = document.getElementById('s4');
      s4.style.opacity = String(clamp(p) * clamp(fadeOut));
      const swap = easeInOut((local - 2.1) / 0.8);
      document.getElementById('s4-a').style.opacity = String(1 - swap);
      document.getElementById('s4-a').style.transform = `scale(${{1 - swap * 0.05}})`;
      document.getElementById('s4-b').style.opacity = String(swap);
      document.getElementById('s4-b').style.transform = `translateX(${{(1 - swap) * 80}}px) scale(${{0.96 + swap * 0.04}})`;
    }} else if (t < 24.2) {{
      const local = t - 19.8;
      const p = easeOut(local / 0.6);
      const fadeOut = local > 3.8 ? 1 - (local - 3.8) / 0.6 : 1;
      const s5 = document.getElementById('s5');
      s5.style.opacity = String(clamp(p) * clamp(fadeOut));
      document.getElementById('s5-left').style.transform = `translateX(${{(1-p)*-50}}px)`;
      document.getElementById('s5-right').style.transform = `translateX(${{(1-p)*50}}px)`;
    }} else {{
      const local = t - 24.2;
      const p = easeOut(local / 0.7);
      const s6 = document.getElementById('s6');
      s6.style.opacity = String(clamp(p));
      s6.style.transform = `scale(${{0.97 + p * 0.03}})`;
    }}
  }};
</script>
</body>
</html>
"""

tmp_dir = tempfile.mkdtemp(prefix="mijote_vid_")
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        page.set_content(HTML)
        page.wait_for_timeout(400)
        for i in range(TOTAL_FRAMES):
            t = i / FPS
            page.evaluate(f"window.renderAt({t:.4f})")
            frame_path = os.path.join(tmp_dir, f"frame_{i:04d}.jpg")
            page.screenshot(path=frame_path, type="jpeg", quality=92)
        browser.close()

    ff = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ff, "-y",
        "-framerate", str(FPS),
        "-i", os.path.join(tmp_dir, "frame_%04d.jpg"),
        "-ss", str(AUDIO_START),
        "-t", str(DURATION),
        "-i", MUSIC,
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-c:v", "libx264",
        "-pix_fmt", "yuv420p",
        "-crf", "18",
        "-preset", "medium",
        "-c:a", "aac",
        "-b:a", "192k",
        "-af", f"afade=t=in:st=0:d=0.6,afade=t=out:st={DURATION - 1.8}:d=1.8",
        "-shortest",
        OUT_MP4,
    ]
    subprocess.run(cmd, check=True)
finally:
    shutil.rmtree(tmp_dir, ignore_errors=True)

print("Rendered launch video:", OUT_MP4, "size:", os.path.getsize(OUT_MP4))
