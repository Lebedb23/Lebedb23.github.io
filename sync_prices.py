"""Generate Universe's public build catalog from the NL retail snapshot."""

import argparse
import json
from collections import defaultdict
from datetime import date
from pathlib import Path
from urllib.parse import unquote, urlencode, urlsplit


ROOT = Path(__file__).resolve().parent
DEFAULT_SNAPSHOT = ROOT.parent / "Planets" / "pc-market-nl" / "view" / "snapshot.json"
DEFAULT_OUT = ROOT / "data" / "builds.json"
PRICEWATCH = "https://tweakers.net/pricewatch/zoeken/"
SCORE_KEYS = ("gaming1080", "gaming1440", "work", "quiet")
DESKTOP_SLOTS = ("cpu", "gpu", "ram", "ssd", "mobo", "psu_case")
MINI_SLOTS = ("system", "cpu", "ram", "ssd")

# Each part is (snapshot partKey, display name, reference euros).
I3_12100 = ("cpu:core-i3-12100", "Intel Core i3-12100 Boxed", 105)
I3_14100 = ("cpu:core-i3-14100", "Intel Core i3-14100 Boxed", 130)
I5_12400 = ("cpu:core-i5-12400", "Intel Core i5-12400 Boxed", 175)
I5_14400 = ("cpu:core-i5-14400", "Intel Core i5-14400 Boxed", 195)
I7_14700 = ("cpu:core-i7-14700", "Intel Core i7-14700 Boxed", 360)
U7_265K = ("cpu:core-ultra-7-265k", "Intel Core Ultra 7 265K", 340)
R5_5500GT = ("cpu:ryzen-5-5500gt", "AMD Ryzen 5 5500GT Boxed", 175)
R5_5600 = ("cpu:ryzen-5-5600", "AMD Ryzen 5 5600 Boxed", 140)
R5_9600X = ("cpu:ryzen-5-9600x", "AMD Ryzen 5 9600X", 195)
R7_5700X = ("cpu:ryzen-7-5700x", "AMD Ryzen 7 5700X", 200)
R7_8700G = ("cpu:ryzen-7-8700g", "AMD Ryzen 7 8700G", 260)
R7_9800X3D = ("cpu:ryzen-7-9800x3d", "AMD Ryzen 7 9800X3D", 400)

ARC_A380 = (None, "ASRock Intel Arc A380 Challenger ITX 6 GB OC", 170)
RTX_4060 = ("gpu:rtx-4060-8g", "GeForce RTX 4060 8 GB", 340)
RTX_5060 = ("gpu:rtx-5060-8g", "GeForce RTX 5060 8 GB", 535)
# The snapshot's 16 GB model key also groups listings for the 8 GB card.
RTX_5060_TI = (None, "ASUS Dual GeForce RTX 5060 Ti 16 GB OC", 820)
RTX_5070 = ("gpu:rtx-5070-12g", "GeForce RTX 5070 12 GB", 1020)
RX_9070_GRE = ("gpu:rx-9070-gre-12g", "Radeon RX 9070 GRE 12 GB", 725)
RX_9070 = ("gpu:rx-9070-16g", "Radeon RX 9070 16 GB", 945)
RX_9070_XT = ("gpu:rx-9070-xt-16g", "Radeon RX 9070 XT 16 GB", 1040)
UHD_730 = (None, "Intel UHD Graphics 730 (у комплекті з CPU)", 0)
UHD_770 = (None, "Intel UHD Graphics 770 (у комплекті з CPU)", 0)

DDR4_16 = (None, "G.Skill Aegis DDR4-3200 16 GB (2×8 GB)", 125)
DDR4_32 = (None, "G.Skill Aegis DDR4-3200 32 GB (2×16 GB)", 255)
DDR5_16 = (None, "Crucial DDR5-4800 16 GB (1×16 GB) CT16G48C40U5", 290)
DDR5_32 = (None, "Patriot Viper Venom DDR5-6000 32 GB (2×16 GB) PVV532G600C36K", 530)

SSD_256 = ("ssd:lexar-nm620:256gb", "Lexar NM620 256 GB NVMe", 70)
SSD_512 = ("ssd:lexar-nm620:512gb", "Lexar NM620 512 GB NVMe", 90)
SSD_1TB = ("ssd:kingston-nv3:1000gb", "Kingston NV3 1 TB NVMe", 150)
PRO_1TB = ("ssd:samsung-990-pro:1000gb", "Samsung 990 PRO 1 TB NVMe", 225)

H610 = ("mobo:retail-e85058f6830a2fdc54f2", "MSI PRO H610M-E DDR4", 70)
B550_HDV = ("mobo:retail-d28fea6e1a7a4a2045c3", "ASRock B550M-HDV", 75)
B550_PRO4 = ("mobo:retail-3e638b3ec464b2c5c1d6", "ASRock B550M Pro4", 105)
B760 = ("mobo:retail-38522b6808bbaf91d3bc", "ASUS Prime B760-Plus D4", 120)
B850M = ("mobo:retail-b83b3835560dc9a2fd21", "ASRock B850M Pro RS", 130)
B860 = ("mobo:retail-2e0cbd2ed47f597b0612", "Gigabyte B860 Gaming X WiFi6E", 185)

CASE_450 = (None, "be quiet! System Power 11 450 W + Aerocool CS-103", 90)
CASE_550 = (None, "Corsair CX550 + Montech AIR 903 Base", 125)
CASE_650 = (None, "Corsair RM650e + Montech AIR 903 Base + Arctic Freezer 36", 165)
CASE_750 = (None, "Corsair RM750e + Montech AIR 903 Base + Arctic Freezer 36", 185)
CASE_850 = (None, "Corsair RM850e + Montech AIR 903 Base + Thermalright Phantom Spirit 120 SE", 205)

# Profiles use budget bands, while the allocation reflects the published parts total.
PROFILE_SPECS = (
    ("gaming", 650, 2500, 1200, (
        (700, "Старт у 1080p", "Підходить для кіберспорту у 1080p і невимогливих ігор на помірних налаштуваннях.",
         (48, 26, 40, 73), (R5_5600, ARC_A380, DDR4_16, SSD_512, B550_HDV, CASE_550)),
        (950, "Комфортні 1080p", "Запускає більшість ігор у 1080p із високими налаштуваннями та DLSS за потреби.",
         (73, 52, 48, 69), (R5_5600, RTX_4060, DDR4_16, SSD_1TB, B550_HDV, CASE_550)),
        (1200, "Швидкі 1080p", "Дає високу частоту кадрів у 1080p і дозволяє грати у 1440p з масштабуванням.",
         (83, 64, 59, 67), (R5_5600, RTX_5060, DDR4_32, SSD_1TB, B550_HDV, CASE_550)),
        (1550, "Комфортні 1440p", "Справляється з сучасними іграми у 1440p на високих налаштуваннях без трасування променів.",
         (89, 81, 67, 63), (R7_5700X, RX_9070_GRE, DDR4_32, SSD_1TB, B550_PRO4, CASE_750)),
        (1950, "Швидкі 1440p", "Підходить для монітора з високою частотою оновлення у 1440p та вибіркових ігор у 4K.",
         (94, 90, 70, 61), (R5_9600X, RX_9070, DDR5_16, SSD_1TB, B850M, CASE_750)),
        (2450, "Ігри у 4K", "Тягне багато ігор у 4K на високих налаштуваннях із масштабуванням у найважчих сценах.",
         (98, 97, 82, 63), (R7_9800X3D, RX_9070_XT, DDR5_32, SSD_1TB, B850M, CASE_850)),
    )),
    ("workstation", 800, 2500, 1400, (
        (850, "Монтаж у 1080p", "Підходить для обробки фото й монтажу у 1080p з апаратним кодуванням Quick Sync.",
         (19, 9, 60, 83), (I5_14400, UHD_730, DDR4_32, SSD_1TB, B760, CASE_650)),
        (1150, "Монтаж із проксі", "Прискорює ефекти у відеоредакторі й дозволяє монтувати матеріал 4K із проксі.",
         (70, 50, 70, 71), (I5_14400, RTX_4060, DDR4_32, SSD_1TB, B760, CASE_550)),
        (1450, "Монтаж 4K і базове 3D", "Підходить для монтажу 4K та рендерингу нескладних сцен у Blender.",
         (81, 63, 78, 70), (I5_14400, RTX_5060, DDR4_32, SSD_1TB, B760, CASE_550)),
        (1900, "Великі сцени 3D", "Відеопам’ять обсягом 16 ГБ вміщує складніші сцени Blender і важчі ефекти в 4K.",
         (89, 76, 91, 62), (I7_14700, RTX_5060_TI, DDR4_32, PRO_1TB, B760, CASE_850)),
        (2450, "Рендеринг і монтаж 4K", "Прискорює паралельний експорт та GPU-рендеринг сцен, що вміщуються у 12 ГБ відеопам’яті.",
         (94, 89, 96, 59), (U7_265K, RTX_5070, DDR5_32, SSD_1TB, B860, CASE_850)),
    )),
    ("office", 450, 1100, 650, (
        (450, "Документи й пошта", "Підходить для браузера, документів і відеодзвінків.",
         (15, 7, 37, 84), (I3_12100, UHD_730, DDR4_16, SSD_256, H610, CASE_450)),
        (650, "Офіс щодня", "Витримує браузер із багатьма вкладками, відеозустрічі та роботу з таблицями.",
         (17, 8, 48, 83), (I5_12400, UHD_730, DDR4_16, SSD_1TB, H610, CASE_450)),
        (850, "Великі таблиці", "Дає змогу одночасно працювати з великими таблицями, звітами й десятками вкладок.",
         (19, 9, 59, 86), (I5_14400, UHD_730, DDR4_32, SSD_1TB, B760, CASE_550)),
        (1050, "Аналітика й віртуальні машини", "Поєднує 20-ядерний процесор і 32 ГБ пам’яті для підготовки звітів та локальних віртуальних машин.",
         (21, 10, 70, 81), (I7_14700, UHD_770, DDR4_32, SSD_1TB, B760, CASE_650)),
    )),
    ("mini", 450, 1200, 750, (
        (450, "Міні для дому", "Компактний ПК для браузера, документів і відтворення відео у 4K.",
         (12, 5, 28, 90), (
             (None, "Beelink EQ14 N150 (16 GB / 500 GB)", 400),
             (None, "Intel N150 (у комплекті)", 0),
             (None, "16 GB DDR4 SO-DIMM (у комплекті)", 0),
             (None, "500 GB NVMe SSD (у комплекті)", 0),
         )),
        (650, "Компактний офіс", "Працює з багатьма вкладками й офісними програмами та підходить для легких ігор.",
         (30, 14, 45, 80), (
             (None, "ASRock DeskMini X300/2.5G + низькопрофільний кулер", 185),
             R5_5500GT,
             (None, "Kingston Fury Impact DDR4-3200 SO-DIMM 16 GB (2×8 GB)", 140),
             SSD_1TB,
         )),
        (850, "Міні для багатозадачності", "Вісім ядер допомагають у багатозадачності, а два мережеві порти дають змогу підключити дві мережі.",
         (27, 13, 54, 86), (
             ("mini_pc:retail-fbd8ac7889f7fe6f34ea", "Acer Revo Box RB102-BARR DT.BQEEH.001 (16 GB / 512 GB)", 780),
             (None, "AMD Ryzen 7 7730U (у комплекті)", 0),
             (None, "16 GB DDR4 SO-DIMM (у комплекті)", 0),
             (None, "512 GB NVMe SSD (у комплекті)", 0),
         )),
        (1150, "Міні з Radeon 780M", "Підходить для обробки фото, розробки та ігор у 1080p на низьких налаштуваннях.",
         (47, 24, 72, 76), (
             (None, "ASRock DeskMini X600/USB4 + низькопрофільний кулер", 220),
             R7_8700G,
             (None, "Crucial DDR5-5600 SO-DIMM 32 GB (2×16 GB) CT2K16G56C46S5", 590),
             SSD_512,
         )),
    )),
)


def public_offers(catalog):
    """Index the public retail fields. Upstream newOffers already filters for stock."""
    offers_by_key = defaultdict(list)
    stores = set()
    for entry in catalog:
        key = entry.get("partKey")
        if not isinstance(key, str) or not key:
            continue
        for offer in entry.get("newOffers", []):
            if offer.get("isOpenbox") is not False or offer.get("inStock", True) is not True:
                continue
            cents, shop, url = (offer.get(key) for key in ("priceCents", "shop", "url"))
            if type(cents) is not int or cents <= 0 or not isinstance(shop, str) or not shop.strip():
                continue
            if not isinstance(url, str) or any(char.isspace() for char in url):
                continue
            try:
                address = urlsplit(url)
                host = address.hostname or ""
            except ValueError:
                continue
            # ServerLama uses a .com address for its NL storefront.
            if (address.scheme not in {"https", "http"} or address.username is not None
                    or not (host.endswith(".nl") or host in {"serverlama.com", "www.serverlama.com"})):
                continue
            public_text = f"{shop} {unquote(url)}".casefold()
            if any(word in public_text for word in ("boskoop", "maxbuy", "scam")):
                continue
            shop = shop.strip()
            offers_by_key[key].append((cents, shop, url))
            stores.add(shop.casefold())
    return offers_by_key, len(stores)


def price_part(slot, spec, offers_by_key):
    key, name, reference = spec
    # Compare in cents before rounding to the nearest whole euro.
    match = min(
        (offer for offer in offers_by_key.get(key, ()) if 45 * reference <= offer[0] <= 220 * reference),
        default=None,
    )
    if match is not None:
        cents, shop, url = match
        estimate, source = (cents + 50) // 100, "live_nl"
    else:
        estimate, source = reference, "market_ref"
        shop = "Tweakers Pricewatch"
        url = f"{PRICEWATCH}?{urlencode({'keyword': name})}"
    return {
        "slot": slot, "partKey": key, "name": name, "estEur": estimate,
        "shop": shop, "url": url, "priceSource": source,
    }


def allocate(parts):
    prices = {part["slot"]: part["estEur"] for part in parts}
    euros = {
        "gpu": prices.get("gpu", 0),
        "cpu": prices["cpu"],
        "memory_storage": prices["ram"] + prices["ssd"],
        "platform": prices.get("mobo", 0) + prices.get("psu_case", 0) + prices.get("system", 0),
    }
    total = sum(euros.values())
    shares = {key: divmod(eur * 100, total) for key, eur in euros.items()}
    # Give the leftover percentage points to the largest fractional shares.
    remaining = 100 - sum(whole for whole, _ in shares.values())
    extra = set(sorted(euros, key=lambda key: shares[key][1], reverse=True)[:remaining])
    return [
        {"key": key, "pct": shares[key][0] + (key in extra), "eur": eur}
        for key, eur in euros.items()
    ]


def build_catalog(snapshot):
    offers_by_key, store_count = public_offers(snapshot["partsCatalog"])
    profiles = []
    matched = 0
    for profile_id, minimum, maximum, default, specs in PROFILE_SPECS:
        slots = MINI_SLOTS if profile_id == "mini" else DESKTOP_SLOTS
        tiers = []
        for budget, label, summary, scores, part_specs in specs:
            parts = [price_part(slot, spec, offers_by_key) for slot, spec in zip(slots, part_specs, strict=True)]
            matched += sum(part["priceSource"] == "live_nl" for part in parts)
            tiers.append({
                "budget": budget, "label": label, "summary": summary,
                "scores": dict(zip(SCORE_KEYS, scores, strict=True)),
                "parts": parts, "allocation": allocate(parts),
            })
        profiles.append({
            "id": profile_id, "minBudget": minimum, "maxBudget": maximum,
            "defaultBudget": default, "tiers": tiers,
        })
    return {
        "updatedAt": date.today().isoformat(), "currency": "EUR",
        "storesTracked": store_count, "liveMatchedParts": matched, "profiles": profiles,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--snapshot", type=Path, default=DEFAULT_SNAPSHOT, help="input snapshot JSON")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="output builds JSON")
    args = parser.parse_args()

    snapshot = json.loads(args.snapshot.read_text(encoding="utf-8-sig"))
    output = build_catalog(snapshot)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(output, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
