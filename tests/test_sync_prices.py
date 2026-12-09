import json
import subprocess
import sys
import tempfile
import unittest
from datetime import date
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import sync_prices


ROOT = Path(__file__).resolve().parents[1]
PROFILE_BUDGETS = {
    "gaming": (650, 2500, 1200, [700, 950, 1200, 1550, 1950, 2450]),
    "workstation": (800, 2500, 1400, [850, 1150, 1450, 1900, 2450]),
    "office": (450, 1100, 650, [450, 650, 850, 1050]),
    "mini": (450, 1200, 750, [450, 650, 850, 1150]),
}


def offer(cents, **fields):
    return {
        "priceCents": cents, "shop": "Testwinkel", "url": "https://testwinkel.nl/product/part",
        "isOpenbox": False, **fields,
    }


class SyncPricesTests(unittest.TestCase):
    def assert_catalog_schema(self, catalog):
        self.assertEqual(set(catalog), {"updatedAt", "currency", "storesTracked", "liveMatchedParts", "profiles"})
        self.assertEqual(date.fromisoformat(catalog["updatedAt"]).isoformat(), catalog["updatedAt"])
        self.assertEqual(catalog["currency"], "EUR")
        for field in ("storesTracked", "liveMatchedParts"):
            self.assertIs(type(catalog[field]), int)
            self.assertGreaterEqual(catalog[field], 0)
        self.assertEqual([profile["id"] for profile in catalog["profiles"]], list(PROFILE_BUDGETS))

        match_count = 0
        for profile in catalog["profiles"]:
            profile_id = profile["id"]
            minimum, maximum, default, budgets = PROFILE_BUDGETS[profile_id]
            self.assertEqual(set(profile), {"id", "minBudget", "maxBudget", "defaultBudget", "tiers"})
            self.assertEqual((profile["minBudget"], profile["maxBudget"], profile["defaultBudget"]),
                             (minimum, maximum, default))
            self.assertEqual([tier["budget"] for tier in profile["tiers"]], budgets)
            for tier in profile["tiers"]:
                with self.subTest(profile=profile_id, budget=tier["budget"]):
                    self.assertEqual(set(tier), {"budget", "label", "summary", "scores", "parts", "allocation"})
                    self.assertIs(type(tier["budget"]), int)
                    for field in ("label", "summary"):
                        self.assertRegex(tier[field], r"[А-Яа-яІіЇїЄєҐґ]")
                    self.assertEqual(set(tier["scores"]), {"gaming1080", "gaming1440", "work", "quiet"})
                    for score in tier["scores"].values():
                        self.assertIs(type(score), int)
                        self.assertIn(score, range(101))
                    slots = ["system", "cpu", "ram", "ssd"] if profile_id == "mini" else [
                        "cpu", "gpu", "ram", "ssd", "mobo", "psu_case",
                    ]
                    self.assertEqual([part["slot"] for part in tier["parts"]], slots)
                    prices = {}
                    for part in tier["parts"]:
                        self.assertEqual(set(part), {"slot", "partKey", "name", "estEur", "shop", "url", "priceSource"})
                        self.assertTrue(part["partKey"] is None or isinstance(part["partKey"], str))
                        self.assertIs(type(part["estEur"]), int)
                        self.assertGreaterEqual(part["estEur"], 0)
                        self.assertTrue(part["name"] and part["shop"])
                        self.assertIn(urlsplit(part["url"]).scheme, {"http", "https"})
                        self.assertIn(part["priceSource"], {"market_ref", "live_nl"})
                        if part["priceSource"] == "market_ref":
                            self.assertEqual(part["shop"], "Tweakers Pricewatch")
                            self.assertEqual(urlsplit(part["url"]).netloc, "tweakers.net")
                            self.assertEqual(parse_qs(urlsplit(part["url"]).query), {"keyword": [part["name"]]})
                        else:
                            match_count += 1
                        prices[part["slot"]] = part["estEur"]
                    self.assertEqual([(bucket["key"], bucket["eur"]) for bucket in tier["allocation"]], [
                        ("gpu", prices.get("gpu", 0)), ("cpu", prices["cpu"]),
                        ("memory_storage", prices["ram"] + prices["ssd"]),
                        ("platform", prices["system"] if profile_id == "mini" else prices["mobo"] + prices["psu_case"]),
                    ])
                    for bucket in tier["allocation"]:
                        self.assertEqual(set(bucket), {"key", "pct", "eur"})
                        self.assertIs(type(bucket["pct"]), int)
                        self.assertIn(bucket["pct"], range(101))
                        self.assertIs(type(bucket["eur"]), int)
                    self.assertEqual(sum(bucket["pct"] for bucket in tier["allocation"]), 100)
        self.assertEqual(match_count, catalog["liveMatchedParts"])
        self.assertNotRegex(json.dumps(catalog).casefold(), r"boskoop|maxbuy|scam|listingid")

    def test_published_catalog_schema(self):
        catalog = json.loads((ROOT / "data" / "builds.json").read_text(encoding="utf-8"))
        self.assert_catalog_schema(catalog)

    def test_cli_matches_public_offers_and_exact_ssd_capacity(self):
        snapshot = {
            "maxBuy": 123,
            "partsCatalog": [
                {
                    "partKey": "cpu:ryzen-5-5600",
                    "name": "Boskoop",
                    "usedOffers": [{"listingId": "private-123", "scamScore": 82, "priceCents": 9000}],
                    "cheapestNewCents": 8000,
                    "newOffers": [
                        offer(8500, isOpenbox=True),
                        offer(9000, inStock=False),
                        offer(9500, shop="Foreign shop", url="https://testwinkel.de/product/cpu"),
                        offer(10000, url="https://testwinkel.nl/Bos%6Boop"),
                        offer(12249),
                        offer(12300, shop="Andere Winkel"),
                    ],
                },
                {"partKey": "ssd:samsung-990-pro", "newOffers": [offer(15900)]},
                {"partKey": "ssd:samsung-990-pro:1000gb", "newOffers": [offer(21950)]},
                {"partKey": "ssd:samsung-990-pro:2000gb", "newOffers": [offer(33900)]},
            ],
        }
        with tempfile.TemporaryDirectory() as temp_dir:
            snapshot_path = Path(temp_dir) / "snapshot.json"
            out_path = Path(temp_dir) / "nested" / "builds.json"
            snapshot_path.write_text(json.dumps(snapshot), encoding="utf-8")
            subprocess.run(
                [sys.executable, "-X", "utf8", str(ROOT / "sync_prices.py"),
                 "--snapshot", str(snapshot_path), "--out", str(out_path)],
                cwd=temp_dir,
                check=True,
                capture_output=True,
                text=True,
            )
            catalog = json.loads(out_path.read_text(encoding="utf-8"))

        self.assert_catalog_schema(catalog)
        self.assertEqual(catalog["storesTracked"], 2)
        self.assertEqual(catalog["liveMatchedParts"], 4)
        cpu = catalog["profiles"][0]["tiers"][0]["parts"][0]
        self.assertEqual((cpu["estEur"], cpu["shop"], cpu["url"], cpu["priceSource"]),
                         (122, "Testwinkel", "https://testwinkel.nl/product/part", "live_nl"))
        ssd = catalog["profiles"][1]["tiers"][3]["parts"][3]
        self.assertEqual((ssd["partKey"], ssd["estEur"], ssd["priceSource"]),
                         ("ssd:samsung-990-pro:1000gb", 220, "live_nl"))

    def test_outlier_guard_checks_cents_and_includes_boundaries(self):
        key = "cpu:example"
        spec = (key, "Test CPU", 100)
        for cents, expected, source in (
            (4499, 100, "market_ref"), (4500, 45, "live_nl"),
            (22000, 220, "live_nl"), (22001, 100, "market_ref"),
        ):
            with self.subTest(cents=cents):
                offers, _ = sync_prices.public_offers([{"partKey": key, "newOffers": [offer(cents)]}])
                part = sync_prices.price_part("cpu", spec, offers)
                self.assertEqual((part["estEur"], part["priceSource"]), (expected, source))
        offers, _ = sync_prices.public_offers([{"partKey": key, "newOffers": [offer(4499), offer(9900)]}])
        self.assertEqual(sync_prices.price_part("cpu", spec, offers)["estEur"], 99)


if __name__ == "__main__":
    unittest.main()
