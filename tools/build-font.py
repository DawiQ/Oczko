#!/usr/bin/env python3
"""The app's display font, one file for every language: Fraunces ExtraBold with
the Cyrillic letters of Literata ExtraBold (Fraunces has none), scaled to the
same units. Both are under the SIL Open Font License 1.1, without a reserved
name; the result keeps that licence (src/info/licenses.ts).

    pip install fonttools && npm run font

Sources: @expo-google-fonts/{fraunces,literata} (devDependencies).
Output: assets/fonts/OczkoDisplay.ttf
"""
import os

from fontTools.misc.transform import Scale
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FONTS = os.path.join(ROOT, "node_modules", "@expo-google-fonts")
OUT = os.path.join(ROOT, "assets", "fonts", "OczkoDisplay.ttf")
NAME = "Oczko Display"
CYRILLIC = range(0x0400, 0x0530)


def main():
    base = TTFont(os.path.join(FONTS, "fraunces", "800ExtraBold", "Fraunces_800ExtraBold.ttf"))
    donor = TTFont(os.path.join(FONTS, "literata", "800ExtraBold", "Literata_800ExtraBold.ttf"))
    # The same height of small letters, so that both scripts look one size.
    k = base["OS/2"].sxHeight / donor["OS/2"].sxHeight
    glyphs, cmap = donor.getGlyphSet(), donor.getBestCmap()
    order = base.getGlyphOrder()
    added = {}
    for code in CYRILLIC:
        src = cmap.get(code)
        if src is None or code in base.getBestCmap():
            continue
        name = "uni%04X" % code
        pen = TTGlyphPen(None)
        # Accented letters are drawn out (no references into the other font).
        glyphs[src].draw(TransformPen(DecomposingPen(pen, glyphs), Scale(k, k)))
        glyph = pen.glyph()
        glyph.recalcBounds(None)
        base["glyf"].glyphs[name] = glyph
        base["hmtx"].metrics[name] = (round(donor["hmtx"][src][0] * k), getattr(glyph, "xMin", 0) if glyph.numberOfContours else 0)
        added[code] = name
    base.setGlyphOrder(order + list(added.values()))
    base["glyf"].glyphOrder = base.getGlyphOrder()
    for table in base["cmap"].tables:
        if table.isUnicode():
            table.cmap.update(added)
    # Cyrillic range bits, and our own name.
    base["OS/2"].ulUnicodeRange1 |= 1 << 9
    notice = "%s; Cyrillic: %s" % (base["name"].getDebugName(0), donor["name"].getDebugName(0))
    for rec in list(base["name"].names):
        if rec.nameID == 0:
            base["name"].setName(notice, 0, rec.platformID, rec.platEncID, rec.langID)
        if rec.nameID in (1, 3, 4, 6, 16, 17):
            base["name"].setName({6: "OczkoDisplay", 17: "ExtraBold"}.get(rec.nameID, NAME), rec.nameID, rec.platformID, rec.platEncID, rec.langID)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    base.save(OUT)
    print("%s: %d Cyrillic letters, %d kB" % (os.path.relpath(OUT, ROOT), len(added), os.path.getsize(OUT) // 1024))


class DecomposingPen:
    """Draws components as outlines."""

    def __init__(self, pen, glyphs):
        self.pen, self.glyphs = pen, glyphs

    def __getattr__(self, name):
        return getattr(self.pen, name)

    def addComponent(self, name, transform):
        self.glyphs[name].draw(TransformPen(self, transform))


if __name__ == "__main__":
    main()
