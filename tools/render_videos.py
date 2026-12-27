"""Render the course clips from docs/content/videos.js using a local Piper voice."""

import json
import subprocess
import sys
import wave
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory

from imageio_ffmpeg import get_ffmpeg_exe
from PIL import Image, ImageDraw, ImageFont
from piper_tts import PiperVoice, SynthesisConfig

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs/videos"
FPS = 12
W, H = 1280, 720
INK = "#1b2147"
BLUE = "#493de0"
MUTED = "#546183"
ORANGE = "#ff8047"
GREEN = "#087455"
CENTERS = [222, 640, 1058]


@lru_cache(None)
def font(size, bold=True):
    try:
        return ImageFont.truetype("Arial Bold.ttf" if bold else "Arial.ttf", size)
    except OSError:
        return ImageFont.truetype("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf", size)


def text(draw, xy, line, size, width, color=INK, bold=True):
    while font(size, bold).getlength(line) > width:
        size -= 1
    draw.text(xy, line, fill=color, font=font(size, bold), anchor="mm")


def icon(draw, name, x, y, color):
    def stroke(*points):
        draw.line([(x + a, y + b) for a, b in points], fill=color, width=6, joint="curve")

    def box(a, b, c, d, r=8):
        draw.rounded_rectangle((x+a, y+b, x+c, y+d), r, outline=color, width=6)

    def ring(a, b, r):
        draw.ellipse((x+a-r, y+b-r, x+a+r, y+b+r), outline=color, width=6)

    if name == "user":
        ring(0, -19, 16)
        draw.arc((x-33, y+4, x+33, y+60), 180, 360, color, 6)
    elif name == "phone":
        box(-24, -38, 24, 38)
        stroke((-6, 26), (6, 26))
        stroke((-8, -26), (8, -26))
    elif name == "ticket":
        box(-28, -35, 28, 35)
        for b in [-15, 0, 15]:
            stroke((-15, b), (6 if b == 15 else 15, b))
    elif name == "server":
        for b in [-30, 4]:
            box(-36, b, 36, b+26)
            ring(-20, b+13, 4)
            stroke((4, b+13), (24, b+13))
    elif name == "clock":
        ring(0, 0, 35)
        stroke((0, -22), (0, 0), (17, 10))
    elif name == "search":
        ring(-8, -8, 26)
        stroke((11, 11), (34, 34))
    elif name == "chart":
        for a, b in [(-34, 6), (-10, -12), (14, -34)]:
            box(a, b, a+17, 32, 3)
    elif name == "alert":
        stroke((-37, 29), (0, -35), (37, 29), (-38, 29))
        stroke((0, -11), (0, 8))
        ring(0, 18, 3)
    elif name == "key":
        ring(-17, 15, 18)
        stroke((-6, 3), (29, -32), (39, -22))
        stroke((15, -18), (25, -8))
    elif name == "lock":
        box(-27, -7, 27, 35)
        draw.arc((x-18, y-36, x+18, y+19), 180, 360, color, 6)
        stroke((0, 8), (0, 22))
    elif name == "code":
        stroke((-17, -20), (-36, 0), (-17, 20))
        stroke((17, -20), (36, 0), (17, 20))
        stroke((9, -28), (-9, 28))
    elif name == "test":
        ring(0, 0, 36)
        stroke((-18, -1), (-4, 14), (20, -12))
    elif name == "retry":
        draw.arc((x-33, y-33, x+33, y+33), -60, 230, color, 6)
        stroke((-27, -36), (-23, -16), (-4, -21))
    elif name == "book":
        box(-38, -28, 2, 28)
        box(-2, -28, 38, 28)
        stroke((-26, -10), (-11, -10))
        stroke((11, -10), (26, -10))
    else:
        raise ValueError(name)


def panel(lesson, video, scene_index, step, poster=False):
    scene = video["scenes"][scene_index]
    img = Image.new("RGB", (W, H), "#f5f5ff")
    d = ImageDraw.Draw(img)
    d.polygon([(46, 73), (71, 28), (96, 73), (82, 73), (71, 54), (60, 73)], BLUE)
    d.ellipse((66, 66, 76, 76), ORANGE)
    d.text((110, 52), "Agent Lab", fill=INK, font=font(34), anchor="lm")
    d.text((1230, 52), "УРОК  " + lesson, fill=BLUE, font=font(28), anchor="rm")
    text(d, (640, 149), video["title"] if poster else scene[0], 54, 1180)
    d.line((222, 315, 1058, 315), fill="#cacbea", width=5)
    d.line((222, 315, CENTERS[step], 315), fill=BLUE, width=5)
    for i, (name, label, _) in enumerate(scene[1:]):
        x = CENTERS[i]
        active = i == step or poster
        fg = BLUE if active else GREEN if i < step else MUTED
        if name == "alert" and (active or i < step):
            fg = "#bc401b"
        d.ellipse((x-83, 232, x+83, 398), fill="white", outline=fg if active else "#d6d9ed", width=5)
        icon(d, name, x, 315, fg)
        text(d, (x, 450), label, 37, 396, fg)
    d.rectangle((0, 522, W, H), INK)
    if poster:
        text(d, (640, 593), "Разбор по шагам", 35, 1150, "white")
    else:
        words = scene[step+1][2].split()
        lines = [""]
        for word in words:
            line = (lines[-1] + " " + word).strip()
            if font(38, False).getlength(line) > 1190:
                lines.append(word)
            else:
                lines[-1] = line
        if len(lines) > 3:
            raise ValueError(lines)
        for i, line in enumerate(lines):
            text(d, (640, 608 + (i-(len(lines)-1)/2)*46), line, 38, 1190, "white", False)
    return img


def render(lesson, number, video, voice, tmp):
    dest = OUT / f"{lesson}-{number}"
    rate = voice.config.sample_rate
    config = SynthesisConfig(length_scale=0.99, noise_scale=0.5, noise_w_scale=0.333)
    timeline = []
    audio = tmp / "voice.wav"
    with wave.open(str(audio), "wb") as wav:
        wav.setparams((1, 2, rate, 0, "NONE", "not compressed"))
        for i, scene in enumerate(video["scenes"]):
            for j, (_, _, phrase) in enumerate(scene[1:]):
                wav.writeframes(bytes(2 * int(rate * (0.38 if j == 0 else 0.13))))
                samples = list(voice.synthesize(phrase, syn_config=config))
                if not samples:
                    raise ValueError(phrase)
                for part in samples:
                    wav.writeframes(part.audio_int16_bytes)
                    wav.writeframes(bytes(2 * int(rate * 0.16)))
                wav.writeframes(bytes(2 * int(rate * (0.47 if j == 2 else 0.17))))
                timeline.append((i, j, round(wav.getnframes() / rate * FPS)))
    total = timeline[-1][-1]
    print(dest.name, round(total/FPS, 1), "s", flush=True)
    panel(lesson, video, 0, 2, True).resize((960, 540), Image.Resampling.LANCZOS).save(str(dest)+".jpg", quality=88)
    args = [get_ffmpeg_exe(), "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
            "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-", "-i", str(audio), "-c:v", "libx264",
            "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-c:a", "aac",
            "-b:a", "64k", "-movflags", "+faststart", str(dest)+".mp4"]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as proc:
        start = 0
        previous = None
        for i, j, end in timeline:
            base = panel(lesson, video, i, j)
            for frame in range(start, end):
                t = min(1, (frame - start + 1) / 6)
                img = base.copy()
                if j and t < 1:
                    diagram = (0, 200, W, 510)
                    img.paste(Image.blend(previous.crop(diagram), base.crop(diagram), t), diagram)
                d = ImageDraw.Draw(img)
                if j and t < 1:
                    x = CENTERS[j-1] + round(418 * t)
                    d.ellipse((x-10, 305, x+10, 325), ORANGE)
                x = CENTERS[j]
                p = (frame - start + 1) / (end - start)
                d.arc((x-94, 221, x+94, 409), -90, -90+360*p, ORANGE, 6)
                d.rectangle((0, H-9, W*(frame+1)/total, H), ORANGE)
                proc.stdin.write(img.tobytes())
            start, previous = end, base
    if proc.returncode:
        raise subprocess.CalledProcessError(proc.returncode, args)


if __name__ == "__main__":
    scripts = subprocess.check_output(["node", "-e",
        "require('./docs/content/videos.js'); process.stdout.write(JSON.stringify(lessonVideos))"], cwd=ROOT)
    voice = PiperVoice.load(sys.argv[1])
    OUT.mkdir(exist_ok=True)
    with TemporaryDirectory() as folder:
        for lesson, videos in json.loads(scripts).items():
            if sys.argv[2:] and lesson not in sys.argv[2:]:
                continue
            for number, video in enumerate(videos, 1):
                render(lesson, number, video, voice, Path(folder))
