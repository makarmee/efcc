"""Import the pinned Football Logos SVG inventory into EFCC's bundled club crest pack."""

import argparse
import base64
import hashlib
import json
import math
import re
import shutil
import stat
import subprocess
import unicodedata
import uuid
import zipfile
from collections import Counter, defaultdict
from pathlib import Path, PurePosixPath
from xml.parsers import expat

UPSTREAM = "https://github.com/JoseArroyave/football-logos"
COMMIT = "5ab11fed47427b3003f4b276554491fe683387b1"
DESTINATION = Path(__file__).resolve().parents[1] / "assets" / "club-crests"
MAX_BYTES = 8 * 1024 * 1024
SVG = "http://www.w3.org/2000/svg"
XLINK = "http://www.w3.org/1999/xlink"
XML = "http://www.w3.org/XML/1998/namespace"
SODIPODI = "http://sodipodi.sourceforge.net/DTD/sodipodi-0.dtd"
INKSCAPE = "http://www.inkscape.org/namespaces/inkscape"
METADATA = {"http://www.w3.org/1999/02/22-rdf-syntax-ns#", "http://purl.org/dc/elements/1.1/",
            "http://creativecommons.org/ns#"}

ELEMENTS = set("""
svg g defs clipPath mask marker pattern symbol use path rect circle ellipse
line polyline polygon text tspan textPath title desc metadata linearGradient
radialGradient stop image filter feBlend feColorMatrix feComponentTransfer
feComposite feConvolveMatrix feDiffuseLighting feDisplacementMap feDistantLight
feDropShadow feFlood feFuncA feFuncB feFuncG feFuncR feGaussianBlur feImage
feMerge feMergeNode feMorphology feOffset fePointLight feSpecularLighting
feSpotLight feTile feTurbulence style
""".split())
COUNTRY_NAMES = {
    "congo-dr": "DR Congo", "cote-d-ivoire": "Côte d’Ivoire",
    "curacao": "Curaçao", "reunion": "Réunion",
    "sao-tome-and-principe": "São Tomé and Príncipe", "usa": "United States",
}
IDENTITIES = {
    "logos/italy/Milan.svg": {"aliases": ["AC Milan"], "source": "https://www.acmilan.com/en/club/ac-milan-logo"},
    "logos/italy/Inter.svg": {"aliases": ["Inter Milan", "FC Internazionale Milano"],
                            "source": "https://www.fifa.com/en/tournaments/mens/club-world-cup/usa-2025/articles/inter-milan-club-profile-history-players-qualified"},
    "logos/france/Paris_Saint-Germain_(PSG).svg": {"aliases": ["Paris Saint-Germain", "PSG"], "source": UPSTREAM},
    "logos/germany/Bayern_Munich.svg": {"aliases": ["Bayern München", "FC Bayern München"],
                                      "source": "https://www.fifa.com/en/articles/uefa-clubs-fifa-club-world-cup"},
}
VERIFIED_ALTERNATES = {
    "logos/germany/Bayern_München.svg": "logos/germany/Bayern_Munich.svg",
}
FRAGMENT = r'#[\w.:-]+'
SAFE_URL = re.compile(rf"""url\(\s*(?P<quote>["']?){FRAGMENT}(?P=quote)\s*\)""", re.I)
UNSAFE_CSS = re.compile(r"[@\\]|\b(?:url|image(?:-set)?|-webkit-image-set|src|expression)\s*\(", re.I)
CSS_COMMENT = re.compile(r"/\*.*?\*/", re.S)
EMBEDDED_RASTER = re.compile(r"data:image/(png|jpeg|gif|webp);base64,([A-Za-z0-9+/=\s]+)\Z", re.I)
LENGTH = re.compile(r"\s*([+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(px|pt|pc|in|cm|mm)?\s*\Z")
CSS_PIXELS = {None: 1, "px": 1, "pt": 96 / 72, "pc": 16, "in": 96, "cm": 96 / 2.54, "mm": 96 / 25.4}
COMPETITION = re.compile(
    r"\b(?:national team|league|ligue|liga|superliga|prvaliga|division|divisione|divisie|"
    r"championnat|championship|cup|football association|football federation|bundesliga|"
    r"regionalliga|serie [abcd]|torneo|copa|coppa|supercopa|supercoppa|pokal|taca|community shield)\b",
    re.I,
)
COMPETITION_NAME_EXCEPTIONS = {"logos/costa-rica/Liga_Deportiva_Alajuelense.svg", "logos/ecuador/Liga_de_Quito.svg"}
COMPETITION_NAMES = {
    "allsvenskan", "categoria primera a", "eredivisie", "franz beckenbauer supercup",
    "nifl premiership", "pko bp ekstraklasa", "primera b metropolitana", "primera c metropolitana",
    "primera federacion", "primera nacional", "scottish premiership", "segunda federacion", "superettan",
}
NON_CLUB_PATHS = {
    "logos/australia/Football_Australia.svg",
    "logos/england/AFC_Richmond.svg",  # Fictional club.
}


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def normalize(value):
    return "".join(c for c in unicodedata.normalize("NFD", value) if not unicodedata.category(c).startswith("M")).lower()


def display_name(stem):
    return " ".join(unicodedata.normalize("NFC", stem).replace("_", " ").split())


def country_name(code):
    return COUNTRY_NAMES.get(code, code.replace("-", " ").title())


def identity_key(country, name):
    return country, normalize(name)


def club_id(country, name):
    slug = re.sub(r"[^a-z0-9]+", "-", normalize(name)).strip("-")[:70].rstrip("-") or "team"
    identity = f"{country}\0{unicodedata.normalize('NFC', name).casefold()}".encode()
    return f"club-{country}-{slug}-{sha256(identity)[:16]}"


def fail(reason):
    raise ValueError(reason)


def safe_css(value):
    normalized = SAFE_URL.sub("", CSS_COMMENT.sub("", value))
    if UNSAFE_CSS.search(normalized):
        fail("unsafe-css")


def safe_href(value, tag):
    if re.fullmatch(FRAGMENT, value):
        return
    embedded = EMBEDDED_RASTER.fullmatch(value)
    if tag in {"image", "feImage"} and embedded:
        kind, text = embedded.groups()
        try:
            raster = base64.b64decode("".join(text.split()), validate=True)
        except ValueError:
            fail("invalid-embedded-raster")
        signatures = {"png": b"\x89PNG\r\n\x1a\n", "jpeg": b"\xff\xd8\xff", "gif": b"GIF8", "webp": b"RIFF"}
        kind = kind.lower()
        if raster.startswith(signatures[kind]) and (kind != "webp" or raster[8:12] == b"WEBP"):
            return
        fail("invalid-embedded-raster")
    fail("external-or-unsafe-reference")


def valid_size(value):
    return math.isfinite(value) and 0 < value <= 16_384


def dimensions(attrs):
    fixed = {}
    for axis in ("width", "height"):
        text = attrs.get(axis)
        match = LENGTH.fullmatch(text) if text else None
        if match:
            fixed[axis] = float(match[1]) * CSS_PIXELS[match[2]]
            if not valid_size(fixed[axis]):
                fail("invalid-dimensions")
        elif text is not None and text.strip() != "100%":
            fail("unresolved-viewport-units")

    view_box = attrs.get("viewBox")
    if view_box is not None:
        try:
            x, y, width, height = map(float, re.split(r"[\s,]+", view_box.strip()))
        except ValueError:
            fail("invalid-viewbox")
        if not all(map(math.isfinite, (x, y, width, height))) or width <= 0 or height <= 0:
            fail("invalid-viewbox")
        if not fixed:
            scale = min(1, 4096 / max(width, height))
            width, height = width * scale, height * scale
            return width, height, {"width": width, "height": height}
        if "width" not in fixed:
            width = fixed["height"] * width / height
            if not valid_size(width):
                fail("invalid-dimensions")
            return width, fixed["height"], {"width": width}
        if "height" not in fixed:
            height = fixed["width"] * height / width
            if not valid_size(height):
                fail("invalid-dimensions")
            return fixed["width"], height, {"height": height}
    if len(fixed) != 2:
        fail("missing-dimensions")
    return fixed["width"], fixed["height"], {}


def inspect_svg(data):
    if not data or len(data) > MAX_BYTES:
        fail("empty-or-oversize-svg")
    try:
        data.decode("utf-8-sig")
    except UnicodeDecodeError:
        fail("invalid-utf8")

    parser = expat.ParserCreate(namespace_separator=" ")
    styles = None
    geometry = None
    insertion = None
    metadata_depth = 0
    artwork = False

    def start(qualified, attrs):
        nonlocal styles, geometry, insertion, artwork, metadata_depth
        namespace, _, tag = qualified.rpartition(" ")
        passive = (namespace == SODIPODI and tag == "namedview") or (metadata_depth and namespace in METADATA)
        if not (namespace == SVG and tag in ELEMENTS or passive) or styles is not None:
            fail("unsafe-or-unsupported-element")
        if metadata_depth or qualified == f"{SVG} metadata":
            metadata_depth += 1
        if geometry is None:
            if tag != "svg":
                fail("invalid-root")
            geometry = dimensions(attrs)
            index = parser.CurrentByteIndex
            insertion = index + re.match(rb"<[^\s/>]+", data[index:]).end()
        if tag in {"path", "rect", "circle", "ellipse", "line", "polyline", "polygon", "text", "image", "use"}:
            artwork = True
        if tag == "style":
            styles = []
        for qualified_attr, value in attrs.items():
            prefix, _, name = qualified_attr.rpartition(" ")
            if name.lower().startswith("on") or name == "base":
                fail("unsafe-attribute")
            if prefix not in {"", SVG, XLINK, XML, INKSCAPE, SODIPODI} and not (metadata_depth and prefix in METADATA):
                fail("unsupported-attribute-namespace")
            if name == "href":
                safe_href(value, tag)
            elif name == "style":
                safe_css(value)
            elif re.search(r"\burl\s*\(", value, re.I) or ("\\" in value and name in {"fill", "stroke", "filter", "mask", "clip-path", "cursor", "marker", "marker-start", "marker-mid", "marker-end"}):
                safe_css(value)

    def end(qualified):
        nonlocal styles, metadata_depth
        if metadata_depth:
            metadata_depth -= 1
        if qualified == f"{SVG} style":
            safe_css("".join(styles))
            styles = None

    def text(value):
        if styles is not None:
            styles.append(value)

    parser.StartElementHandler = start
    parser.EndElementHandler = end
    parser.CharacterDataHandler = text
    parser.StartDoctypeDeclHandler = lambda *_: fail("doctype")
    parser.ProcessingInstructionHandler = lambda *_: fail("processing-instruction")
    parser.ExternalEntityRefHandler = lambda *_: fail("external-entity")
    try:
        parser.Parse(data, True)
    except expat.ExpatError as error:
        raise ValueError("malformed-xml") from error

    if not artwork:
        fail("no-drawable-elements")
    width, height, missing = geometry
    if missing:
        root_attrs = re.match(rb"""(?:[^<>"']|"[^"]*"|'[^']*')*>""", data[insertion:])
        original_attrs = root_attrs[0]
        missing_keys = {axis.encode() for axis in missing}
        updated_attrs = re.sub(
            rb"""\s+([^\s=]+)\s*=\s*(["'])(.*?)\2""",
            lambda attr: b"" if attr[1] in missing_keys and attr[3].strip() == b"100%" else attr[0],
            original_attrs, flags=re.S,
        )
        viewport = "".join(f' {axis}="{value:.12g}"' for axis, value in missing.items()).encode()
        data = data[:insertion] + viewport + updated_attrs + data[insertion + len(original_attrs):]
    return data, width, height, bool(missing)


def write_json(path, value, compact=False):
    options = {"separators": (",", ":")} if compact else {"indent": 2}
    path.write_text(json.dumps(value, ensure_ascii=False, **options) + "\n", encoding="utf-8")


def import_inventory(files, read, destination, size_of):
    discovered = sorted(path for path in files if path.lower().endswith(".svg"))
    candidates = defaultdict(list)
    exclusions = []
    hashes = defaultdict(list)
    countries = {}

    for path in discovered:
        parts = PurePosixPath(path).parts
        if len(parts) != 3 or parts[0] != "logos" or not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", parts[1]):
            exclusions.append({"path": path, "reason": "outside-country-logo-folders"})
            continue
        country, filename = parts[1:]
        name = display_name(PurePosixPath(filename).stem)
        if not name or not any(c.isalnum() for c in name) or any(unicodedata.category(c) == "Cc" for c in name):
            exclusions.append({"path": path, "reason": "unidentifiable-name"})
            continue
        key = normalize(name)
        if (country == "tournaments" or key in COMPETITION_NAMES or key in {normalize(country_name(country)), country}
                or (COMPETITION.search(key) and path not in COMPETITION_NAME_EXCEPTIONS)):
            exclusions.append({"path": path, "reason": "association-or-competition-mark"})
            continue
        if path in NON_CLUB_PATHS:
            exclusions.append({"path": path, "reason": "known-non-club-or-fictional-mark"})
            continue
        if size_of(path) > MAX_BYTES:
            exclusions.append({"path": path, "reason": "empty-or-oversize-svg"})
            continue
        source = read(path)
        source_hash = sha256(source)
        hashes[source_hash].append(path)
        try:
            _, width, height, normalized = inspect_svg(source)
        except ValueError as error:
            exclusions.append({"path": path, "reason": str(error), "sourceSha256": source_hash})
            continue
        candidates[identity_key(country, name)].append({
            "id": club_id(country, name), "name": name, "country": country, "path": path,
            "sourceSha256": source_hash, "width": width, "height": height, "intrinsicDimensionsAdded": normalized,
        })

    imported = []
    valid_paths = {item["path"] for matches in candidates.values() for item in matches}
    asset_directory = destination / "assets"
    asset_directory.mkdir()
    for matches in candidates.values():
        if len({item["sourceSha256"] for item in matches}) > 1:
            exclusions.extend({"path": item["path"], "reason": "ambiguous-country-and-name",
                               "sourceSha256": item["sourceSha256"]} for item in matches)
            continue
        entry, *copies = matches
        exclusions.extend({"path": item["path"], "reason": "duplicate-identity-and-artwork", "kept": entry["path"]}
                          for item in copies)
        primary = VERIFIED_ALTERNATES.get(entry["path"])
        if primary in valid_paths:
            exclusions.append({"path": entry["path"], "reason": "verified-alternate-crest", "kept": primary,
                               "sourceSha256": entry["sourceSha256"]})
            continue
        source = read(entry["path"])
        asset, *_ = inspect_svg(source)
        filename = f'{entry["id"]}.svg'
        if (asset_directory / filename).exists():
            fail(f"Club ID collision for {entry['path']}")
        (asset_directory / filename).write_bytes(asset)
        countries[entry["country"]] = country_name(entry["country"])
        verified = IDENTITIES.get(entry["path"])
        imported.append({**entry, "file": f"assets/{filename}", "bytes": len(asset), "sha256": sha256(asset),
                         **({"verifiedAliases": verified} if verified else {})})

    counts = Counter(entry["country"] for entry in imported)
    duplicates = [{"sourceSha256": hash_, "paths": paths} for hash_, paths in hashes.items() if len(paths) > 1]
    summary = {
        "discoveredSvg": len(discovered), "importedClubs": len(imported), "importedCountries": len(countries),
        "importedBytes": sum(item["bytes"] for item in imported),
        "identicalArtworkGroups": len(duplicates),
        "identicalArtworkFilesBeyondFirst": sum(len(group["paths"]) - 1 for group in duplicates),
        "excludedFiles": len(exclusions), "exclusionReasons": dict(sorted(Counter(item["reason"] for item in exclusions).items())),
        "countries": dict(sorted(counts.items())),
    }
    report = {
        "repository": UPSTREAM, "commit": COMMIT, "license": "MIT (upstream repository)",
        "underlyingArtworkRights": "unresolved; local evaluation only",
        "summary": summary, "imported": imported,
        "excluded": sorted(exclusions, key=lambda item: item["path"]), "identicalArtwork": duplicates,
    }
    rows = [[item["id"], item["name"], item["country"],
             *([item["verifiedAliases"]["aliases"]] if "verifiedAliases" in item else [])] for item in imported]
    write_json(destination / "catalog.json", {"countries": dict(sorted(countries.items())), "clubs": rows}, compact=True)
    write_json(destination / "import-report.json", report)
    return summary


def import_zip(archive_path, destination):
    with zipfile.ZipFile(archive_path) as archive:
        if archive.comment.decode("ascii") != COMMIT:
            fail("Expected the commit-pinned GitHub source ZIP with its Git archive commit comment.")
        files = {}
        for item in archive.infolist():
            parts = PurePosixPath(item.filename).parts
            if len(parts) < 2 or item.is_dir() or stat.S_ISLNK(item.external_attr >> 16):
                continue
            path = "/".join(parts[1:])
            if path in files:
                fail(f"Duplicate archive path: {path}")
            files[path] = item
        read = lambda path: archive.read(files[path])
        return import_source(files, read, destination, lambda path: files[path].file_size)


def import_git(directory, destination):
    def git(*args):
        return subprocess.check_output(["git", "-C", directory, *args])

    if git("rev-parse", "HEAD").decode().strip() != COMMIT:
        fail(f"Check out the pinned upstream commit {COMMIT} before importing.")
    dirty = git("status", "--porcelain", "--untracked-files=all", "--", "logos", "images", "LICENSE", "README.md")
    if dirty:
        fail("The upstream checkout contains changes to the source inventory.")
    files = [name for name in git("ls-files", "-z").decode("utf-8").split("\0") if name]
    return import_source(files, lambda path: (directory / path).read_bytes(), destination,
                         lambda path: (directory / path).stat().st_size)


def import_source(files, read, destination, size_of):
    summary = import_inventory(files, read, destination, size_of)
    for name in ("LICENSE", "README.md"):
        (destination / name).write_bytes(read(name))
    if not summary["importedClubs"] or not summary["importedCountries"]:
        fail("The source produced no club crests.")
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Pinned GitHub source ZIP or clean Git checkout")
    args = parser.parse_args()
    DESTINATION.parent.mkdir(exist_ok=True)
    staging = DESTINATION.parent / f".club-crest-import-{uuid.uuid4().hex}"
    staging.mkdir()
    previous = staging / "previous"
    try:
        prepared = staging / "prepared"
        prepared.mkdir()
        run = import_git if args.source.is_dir() else import_zip
        summary = run(args.source.resolve(), prepared)
        if DESTINATION.exists():
            DESTINATION.rename(previous)
        try:
            prepared.rename(DESTINATION)
        except OSError:
            if previous.exists():
                previous.rename(DESTINATION)
            raise
    except BaseException:
        # Keep a backup if restoring it failed, so a retry can recover it.
        if not previous.exists():
            shutil.rmtree(staging)
        raise
    else:
        shutil.rmtree(staging)
    print(json.dumps(summary, ensure_ascii=True, indent=2))


if __name__ == "__main__":
    main()
