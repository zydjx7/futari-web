import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
// Pillow preserves transparent edges when the illustrator supplies an oversized original.
execFileSync(
  process.env.PYTHON || "python",
  [
    "-c",
    `
from pathlib import Path
from PIL import Image
folder = Path("outputs/绘本兔窝/新道具单图")
atlas = Image.new("RGBA", (1536, 1280))
with Image.open(folder / "goods-15.webp") as original:
    for index in range(15):
        x, y = index % 4 * 256, index // 4 * 256
        atlas.paste(original.crop((x, y, x+256, y+256)), (index % 6 * 256, index // 6 * 256))
for index, name in enumerate("xmastree giftbox rockinghorse openbook gingerbread collar scarf headapple kiwitag glasses clover".split(), 15):
    with Image.open(folder / (name + ".png")) as source:
        icon = source.convert("RGBA")
        icon.thumbnail((248, 248), Image.Resampling.LANCZOS)
        atlas.paste(icon, (index % 6 * 256 + (256-icon.width)//2, index // 6 * 256 + (256-icon.height)//2))
atlas.save("src/modules/rabbit/art/goods.webp", lossless=True, exact=True)
`,
  ],
  { cwd: fileURLToPath(new URL("../", import.meta.url)), stdio: "inherit" },
);
