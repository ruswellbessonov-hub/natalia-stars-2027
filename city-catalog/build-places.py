"""Build the browser's GeoNames locality shards for the 15 former Soviet republics."""
import argparse
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
import json
import re
from pathlib import Path
import tempfile
import time
import unicodedata
from urllib.request import urlopen
from zipfile import ZipFile

COUNTRIES = "AM AZ BY EE GE KZ KG LV LT MD RU TJ TM UA UZ".split()
BASE = "https://download.geonames.org/export/dump/"
EXCLUDED = {"PPLX", "PPLS", "PPLW", "PPLF", "PPLR"}
TRANSLIT = dict(zip("абвгдежзийклмнопрстуфхцчшщъыьэюя", (
    "a b v g d e zh z i y k l m n o p r s t u f kh ts ch sh shch _ y _ e yu ya"
).split()))
SUPPORTED_NAME = re.compile(r"[A-Za-zА-Яа-яЁёІіЇїЄєҐґЎў\u0530-\u058f\u10a0-\u10ff\u00c0-\u024f]")
TRANSLIT.update({"ъ": "", "ь": "", "і": "i", "ї": "yi", "є": "ye", "ґ": "g", "ў": "u"})

def key(text):
    return "".join(c for c in unicodedata.normalize("NFD", text.lower())
                   if unicodedata.category(c)[0] in "LN")

def load_file(cache, name):
    path = cache / name.replace("/", "-")
    if path.exists():
        return path
    for attempt in range(3):
        try:
            with urlopen(BASE + name, timeout=90) as response:
                data = response.read()
            if name.endswith(".zip"):
                with tempfile.TemporaryFile() as temp:
                    temp.write(data)
                    with ZipFile(temp) as archive:
                        if archive.testzip() is not None:
                            raise ValueError(f"Corrupted archive: {name}")
            path.write_bytes(data)
            return path
        except (OSError, ValueError) as error:
            if attempt == 2:
                raise RuntimeError(f"Unable to download {name}") from error
            time.sleep(2 ** attempt)

def rows(path, code):
    with ZipFile(path) as archive, archive.open(code + ".txt") as stream:
        for line in stream:
            yield line.decode("utf-8").rstrip("\r\n").split("\t")

def country_records(cache, code, regions):
    fields = {
        row[0]: row
        for row in rows(load_file(cache, code + ".zip"), code)
        if len(row) == 19 and row[6] == "P" and row[7] not in EXCLUDED
        and row[8] == code and row[17]
    }
    names = defaultdict(set)
    russian = {}
    local_regions = {}
    region_ids = {value[1] for region, value in regions.items() if region.startswith(code + ".")}
    for row in rows(load_file(cache, "alternatenames/" + code + ".zip"), code):
        if len(row) < 8:
            continue
        _, place_id, language, name, preferred, _, colloquial, historic = row[:8]
        if language != "ru" or not name:
            continue
        if place_id in fields:
            names[place_id].add(name)
        elif place_id not in region_ids:
            continue
        if historic or colloquial:
            continue
        target = russian if place_id in fields else local_regions
        candidate = (preferred != "1", name)
        if place_id not in target or candidate < target[place_id]:
            target[place_id] = candidate
    for place_id, row in fields.items():
        name, ascii_name, alternatives = row[1:4]
        region_key = code + "." + row[10]
        region, region_id = regions.get(region_key, ("", ""))
        region = local_regions.get(region_id, (False, region))[1]
        aliases = {name, ascii_name, *alternatives.split(","), *names[place_id]}
        aliases = sorted(alias for alias in aliases if len(key(alias)) >= 2 and SUPPORTED_NAME.search(alias))
        display = russian.get(place_id, (False, name))[1]
        record = [place_id, display, ascii_name, code, region, float(row[4]), float(row[5]),
                  row[17], int(row[14] or 0), aliases]
        yield record

def build(cache, output):
    regions = {}
    for line in load_file(cache, "admin1CodesASCII.txt").read_text(encoding="utf-8").splitlines():
        code, name, _, place_id = line.split("\t")
        regions[code] = (name, place_id)
    shards = defaultdict(list)
    counts = Counter()

    def collect(code):
        return list(country_records(cache, code, regions))

    with ThreadPoolExecutor(max_workers=6) as pool:
        for records in pool.map(collect, COUNTRIES):
            assert records, "A country dataset is empty"
            for record in records:
                counts[record[3]] += 1
                keys = [key(value) for value in [record[1], record[2], *record[9]]]
                initials = set()
                for value in keys:
                    latin = "".join(TRANSLIT.get(c, c) for c in value)
                    initials.update(v[:2] for v in (value, latin) if len(v) >= 2)
                for initial in initials:
                    shards["-".join(f"{ord(char):x}" for char in initial)].append(record)
    output.mkdir(parents=True, exist_ok=True)
    for path in output.glob("*.json"):
        path.unlink()
    for shard, records in sorted(shards.items()):
        (output / (shard + ".json")).write_text(
            json.dumps(records, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    (output / "manifest.json").write_text(json.dumps({
        "shards": sorted(shards), "counts": dict(counts)
    }), encoding="utf-8")
    print(f"GeoNames places: {sum(counts.values()):,} across {len(counts)} countries")
    print(json.dumps(dict(counts), sort_keys=True))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=Path(".geonames-cache"))
    parser.add_argument("--output", type=Path, default=Path("dist/places-v1"))
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    build(args.cache, args.output)
