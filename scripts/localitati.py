"""Generează public/localitati/*.json din SIRUTA (INS, CC BY 4.0).
și public/coordonate.json din OpenStreetMap (ODbL), prin pachetul npm @nspot/geo-pack-romania-localities.
Rulare: python3 scripts/localitati.py <dosar github.com/romania/siruta>/data/latest <pack.json>"""
import collections, csv, json, re, sys, unicodedata
from pathlib import Path

src, out = Path(sys.argv[1]), Path(__file__).parent.parent / "public/localitati"
CODES = dict(zip([*range(1, 41), 51, 52], "AB AR AG BC BH BN BT BV BR BZ CS CJ CT CV DB DJ GL GJ HR HD IL IS IF MM MH MS NT OT PH SM SJ SB SV TR TM TL VS VL VN B CL GR".split()))
# Verificare: codul trebuie să corespundă numelui din SIRUTA.
CHECK = {"GL": "GALAȚI", "SV": "SUCEAVA", "IS": "IAȘI", "VN": "VRANCEA", "B": "BUCUREȘTI", "GR": "GIURGIU", "CL": "CĂLĂRAȘI", "HD": "HUNEDOARA"}
SMALL = set("de din cu la pe sub lui cel cea al ale a în și între peste după dintre către spre lângă".split())

def name(s):
    s = re.sub(r"\s+", " ", s.strip()).lower()
    first = [True]
    def cap(m):
        w = m.group(0)
        if re.fullmatch(r"[ivx]+", w) and len(w) > 1: r = w.upper()
        elif w in SMALL and not first[0]: r = w
        else: r = w[0].upper() + w[1:]
        first[0] = False
        return r
    return re.sub(r"[^\W\d_]+", cap, s)

rows = lambda f: list(csv.DictReader(open(src / f, encoding="utf-8")))
assert len(CODES) == 42
names_by_code = {CODES[int(r["judet_cod_numeric"])]: r["nume"] for r in rows("judete.csv")}
assert all(names_by_code[k].endswith(v) for k, v in CHECK.items())
geo = {f["properties"]["code"]: f["geometry"] for f in json.load(open(sys.argv[2], encoding="utf-8"))["localities"]["features"]}
uat = {u["siruta"]: u for u in rows("uat.csv")}
by = collections.defaultdict(list)
for r in rows("localitati.csv"):
    p = uat.get(r["siruta_parinte"])
    town = p and re.match(r"(MUNICIPIUL|ORAȘUL|ORAȘ) (.+)", p["nume"])
    parent = ("oraș " + name(town[2])) if town else ("com. " + name(p["nume"])) if p else ""
    by[CODES[int(r["judet_cod_numeric"])]].append((name(r["nume"]), parent, r["siruta"], r["siruta_parinte"]))
plain = lambda s: "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
total = 0
point = lambda s: [round(geo[s]["coordinates"][1], 3), round(geo[s]["coordinates"][0], 3)] if geo.get(s) else None
near = collections.defaultdict(list)  # punctele fiecărei comune, pentru cele câteva localități fără punct propriu
for items in by.values():
    for *_, s, p in items:
        if point(s): near[p].append(point(s))
coords, missing = {"B": {"București": [44.434, 26.103]}}, 0
for code, items in by.items():
    if code == "B": continue
    n = collections.Counter(a for a, *_ in items)
    names, coords[code] = [], {}
    for a, p, s, u in items:
        main = p.split(" ", 1)[-1] == a  # reședința păstrează numele simplu
        names.append(a if n[a] == 1 or (main and p.startswith("oraș")) else f"{a} ({p})")
        pts = near[u]
        xy = point(s) or (pts and [round(sum(c) / len(pts), 3) for c in zip(*pts)])
        if xy: coords[code].setdefault(names[-1], xy)
        else: missing += 1
    names = sorted(set(names), key=lambda x: (plain(x), x))
    total += len(names)
    (out / f"{code}.json").write_text(json.dumps(names, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
(out.parent / "coordonate.json").write_text(json.dumps(coords, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("fără coordonate:", missing)
print(len(by), "județe,", total, "localități, cel mai lung nume:", max((x for f in out.glob("*.json") for x in json.loads(f.read_text())), key=len))
