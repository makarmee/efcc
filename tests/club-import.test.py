import importlib.util
import json
import sys
import tempfile
import unittest
from pathlib import Path

sys.dont_write_bytecode = True
SOURCE = Path(__file__).resolve().parents[1] / "scripts" / "import-club-crests.py"
SPEC = importlib.util.spec_from_file_location("crest_import", SOURCE)
CRESTS = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(CRESTS)


def svg(art, viewport='viewBox="0 0 30 50"'):
    return f'<svg xmlns="http://www.w3.org/2000/svg" {viewport}>{art}</svg>'.encode()


class CrestImportTests(unittest.TestCase):
    def test_intrinsic_dimensions_preserve_artwork_and_matching_ratio(self):
        original = svg('<path d="M 4 3 L 15 12 Z" fill="transparent"/>')
        data, width, height, changed = CRESTS.inspect_svg(original)
        self.assertEqual((width, height, changed), (30, 50, True))
        self.assertEqual(data.replace(b' width="30" height="50"', b'', 1), original)
        self.assertEqual(CRESTS.inspect_svg(data), (data, 30, 50, False))
        data, width, height, changed = CRESTS.inspect_svg(svg('<rect width="8" height="8"/>', 'width="15" viewBox="0 0 30 50"'))
        self.assertEqual((width, height, changed), (15, 25, True))
        self.assertIn(b'height="25"', data)
        CRESTS.inspect_svg(svg('<defs><linearGradient id="ink"/></defs><path fill="url(#ink)" d="M0 0h8v8Z"/>'))
        percent = svg('<rect width="8" height="8"/>', 'width="100%" height="100%" viewBox="0 0 30 50"')
        sized, width, height, changed = CRESTS.inspect_svg(percent)
        self.assertEqual((width, height, changed), (30, 50, True))
        self.assertNotIn(b"100%", sized)
        self.assertEqual(CRESTS.inspect_svg(sized), (sized, 30, 50, False))
        self.assertEqual(CRESTS.inspect_svg(svg('<path/>', 'width="1in" height="72pt"'))[1:], (96, 96, False))

    def test_rejects_malformed_active_and_external_content(self):
        cases = [
            (b"<!DOCTYPE svg><svg/>", "doctype"),
            (b'<?xml-stylesheet href="evil.css"?>' + svg('<path/>'), "processing-instruction"),
            (svg('<path>'), "malformed-xml"),
            (svg('<script>active()</script>'), "unsupported-element"),
            (svg('<foreignObject/>'), "unsupported-element"),
            (svg('<path onload="active()"/>'), "unsafe-attribute"),
            (svg('<use href="https://example.test/outer.svg#crest"/>'), "unsafe-reference"),
            (svg('<image href="data:image/svg+xml;base64,PHN2Zy8+"/>'), "unsafe-reference"),
            (svg('<image href="data:image/png;base64,bm90LXBuZw=="/>'), "invalid-embedded-raster"),
            (svg('<path fill="url(//example.test/paint)"/>'), "unsafe-css"),
            (svg('<style>@import "another.css";</style><path/>'), "unsafe-css"),
            (svg('<style>path{fill:u\\72l(//example.test/paint)}</style><path/>'), "unsafe-css"),
            (svg('<path style="fill:ima/**/ge-set(\'https://example.test/a\')"/>'), "unsafe-css"),
            (svg('<path/>', 'viewBox="0 0 -4 40"'), "invalid-viewbox"),
            (svg('<path/>', 'width="20"'), "missing-dimensions"),
        ]
        for data, reason in cases:
            with self.subTest(reason=reason), self.assertRaisesRegex(ValueError, reason):
                CRESTS.inspect_svg(data)

    def test_catalog_reports_conflicts_duplicates_and_country_specific_ids(self):
        first = svg('<path d="M0 0h8v8Z"/>')
        second = svg('<circle r="8"/>')
        files = {
            "logos/brazil/São_FC.svg": first,
            "logos/brazil/São_FC.svg": first,
            "logos/portugal/São_FC.svg": first,
            "logos/spain/Río_FC.svg": first,
            "logos/spain/Rio_FC.svg": second,
            "images/badge.svg": first,
            "logos/england/England.svg": second,
            "logos/england/Premier_League.svg": second,
            "logos/tournaments/UEFA.svg": first,
            "logos/france/Damaged.svg": b"<svg>",
        }
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory)
            summary = CRESTS.import_inventory(files, files.__getitem__, target, lambda name: len(files[name]))
            report = json.loads((target / "import-report.json").read_text(encoding="utf-8"))
            catalog = json.loads((target / "catalog.json").read_text(encoding="utf-8"))
            self.assertEqual(summary["discoveredSvg"], 10)
            self.assertEqual(summary["importedClubs"], 2)
            self.assertEqual(summary["importedCountries"], 2)
            self.assertEqual(summary["identicalArtworkGroups"], 1)
            self.assertEqual(summary["exclusionReasons"]["ambiguous-country-and-name"], 2)
            self.assertEqual(summary["exclusionReasons"]["duplicate-identity-and-artwork"], 1)
            self.assertEqual(summary["exclusionReasons"]["association-or-competition-mark"], 3)
            self.assertEqual(catalog["countries"], {"brazil": "Brazil", "portugal": "Portugal"})
            self.assertEqual({row[0] for row in catalog["clubs"]},
                             {CRESTS.club_id(country, "São FC") for country in ("brazil", "portugal")})
            self.assertEqual(CRESTS.club_id("brazil", "São FC"), CRESTS.club_id("brazil", "São FC"))
            for entry in report["imported"]:
                self.assertEqual(entry["sourceSha256"], CRESTS.sha256(first))
                self.assertEqual(entry["sha256"], CRESTS.sha256((target / entry["file"]).read_bytes()))


if __name__ == "__main__":
    unittest.main()
