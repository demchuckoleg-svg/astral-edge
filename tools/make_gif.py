import sys
import glob
import os
from PIL import Image

frames_dir = sys.argv[1]
out_gif = sys.argv[2]
duration_ms = int(sys.argv[3]) if len(sys.argv) > 3 else 55
max_w = int(sys.argv[4]) if len(sys.argv) > 4 else 640

files = sorted(glob.glob(os.path.join(frames_dir, "f_*.png")))
if not files:
    raise SystemExit("No frames found")

imgs = []
for f in files:
    im = Image.open(f).convert("RGB")
    if im.width > max_w:
        ratio = max_w / im.width
        im = im.resize((max_w, int(im.height * ratio)), Image.Resampling.LANCZOS)
    imgs.append(im.quantize(colors=128, method=Image.Quantize.MEDIANCUT))

imgs[0].save(
    out_gif,
    save_all=True,
    append_images=imgs[1:],
    duration=duration_ms,
    loop=0,
    optimize=True,
)
print(f"Created GIF: {out_gif} ({os.path.getsize(out_gif) / 1024:.1f} KB, {len(imgs)} frames)")
