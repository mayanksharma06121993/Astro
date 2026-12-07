"""Encode the supplied formal portrait without modifying facial features."""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("portrait", type=Path)
options = parser.parse_args()
destination = Path(__file__).resolve().parents[1] / "public-site" / "assets"
with Image.open(options.portrait) as original:
    image = ImageOps.exif_transpose(original).convert("RGB")
    for width in (360, 600, 900):
        size = (width, round(image.height * width / image.width))
        image.resize(size, Image.Resampling.LANCZOS).save(
            destination / f"formal-{width}.webp", quality=88, method=6
        )
    thumbnail = ImageOps.fit(image, (160, 160), centering=(0.5, 0.33))
    thumbnail.save(destination / "formal-thumbnail.webp", quality=88)
    social = Image.new("RGB", (1200, 630), "#101a2c")
    social.paste(ImageOps.fit(image, (460, 630)), (740, 0))
    draw = ImageDraw.Draw(social)
    fonts = Path("C:/Windows/Fonts")
    draw.line((70, 182, 148, 182), fill="#ebca88", width=3)
    draw.text((68, 220), "Bharat Patni", font=ImageFont.truetype(str(fonts / "georgia.ttf"), 82), fill="#f8f1e4")
    draw.text((73, 340), "Vedic astrology consultations", font=ImageFont.truetype(str(fonts / "segoeui.ttf"), 37), fill="#ebca88")
    draw.text((73, 404), "Indore, India", font=ImageFont.truetype(str(fonts / "segoeui.ttf"), 27), fill="#f8f1e4")
    social.save(destination / "social.webp", quality=86, method=6)
