"""Generează public/localitati/*.json din SIRUTA (INS, CC BY 4.0).
Rulare: python3 scripts/localitati.py <dosar github.com/romania/siruta>/data/latest"""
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
uat = {u["siruta"]: u for u in rows("uat.csv")}
by = collections.defaultdict(list)
for r in rows("localitati.csv"):
    p = uat.get(r["siruta_parinte"])
    town = p and re.match(r"(MUNICIPIUL|ORAȘUL|ORAȘ) (.+)", p["nume"])
    parent = ("oraș " + name(town[2])) if town else ("com. " + name(p["nume"])) if p else ""
    by[CODES[int(r["judet_cod_numeric"])]].append((name(r["nume"]), parent))
plain = lambda s: "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
total = 0
for code, items in by.items():
    if code == "B": continue
    n = collections.Counter(a for a, _ in items)
    names = []
    for a, p in items:
        main = p.split(" ", 1)[-1] == a  # reședința păstrează numele simplu
        names.append(a if n[a] == 1 or (main and p.startswith("oraș")) else f"{a} ({p})")
    names = sorted(set(names), key=plain)
    total += len(names)
    (out / f"{code}.json").write_text(json.dumps(names, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print(len(by), "județe,", total, "localități, cel mai lung nume:", max((x for f in out.glob("*.json") for x in json.loads(f.read_text())), key=len))
