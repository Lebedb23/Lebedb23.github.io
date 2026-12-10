import unittest
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from urllib.parse import unquote, urljoin, urlsplit


ROOT = Path(__file__).resolve().parents[1]
SITE_URL = "https://lebedb23.github.io/"
SITEMAP_NS = "{http://www.sitemaps.org/schemas/sitemap/0.9}"
GUIDES = (
    "videokaart-kiezen-2026",
    "processor-kiezen-am5",
    "beste-nvme-ssd-2tb",
    "ddr5-en-voeding-kiezen",
)
LANGUAGES = {"nl", "en", "uk"}
VOID_TAGS = {
    "area", "base", "br", "col", "embed", "hr", "img", "input",
    "link", "meta", "param", "source", "track", "wbr",
}


class SiteHTMLParser(HTMLParser):
    """Check balanced, explicitly closed markup and collect element attributes."""

    def __init__(self):
        super().__init__()
        self.elements = []
        self.open_tags = []
        self.errors = []

    def handle_starttag(self, tag, attrs):
        self.elements.append((tag, dict(attrs), self.getpos()[0]))
        if tag not in VOID_TAGS:
            self.open_tags.append(tag)

    def handle_startendtag(self, tag, attrs):
        self.elements.append((tag, dict(attrs), self.getpos()[0]))

    def handle_endtag(self, tag):
        if self.open_tags and self.open_tags[-1] == tag:
            self.open_tags.pop()
        else:
            self.errors.append(f"line {self.getpos()[0]}: unexpected </{tag}>")


def page_url(page):
    route = page.removesuffix("index.html") if PurePosixPath(page).name == "index.html" else page
    return urljoin(SITE_URL, route)


def local_target(page, reference):
    url = urlsplit(urljoin(page_url(page), reference))
    if (url.scheme, url.netloc) != ("https", "lebedb23.github.io"):
        return None
    path = unquote(url.path).lstrip("/")
    if url.path.endswith("/"):
        path += "index.html"
    return path


class SiteIntegrityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files = {
            path.relative_to(ROOT).as_posix()
            for path in ROOT.rglob("*")
            if path.is_file()
        }
        cls.pages = {}
        for page in sorted(path for path in cls.files if path.endswith(".html") and not path.startswith("google")):
            parser = SiteHTMLParser()
            parser.feed((ROOT / page).read_text(encoding="utf-8"))
            parser.close()
            cls.pages[page] = parser

    def test_all_html_pages_parse_cleanly(self):
        self.assertEqual(len(self.pages), 18)
        for page, parser in self.pages.items():
            with self.subTest(page=page):
                self.assertEqual(parser.errors, [])
                self.assertEqual(parser.open_tags, [], "unclosed tags")
                tags = [tag for tag, _, _ in parser.elements]
                for tag in ("html", "head", "body"):
                    self.assertEqual(tags.count(tag), 1, f"expected one <{tag}>")

    def test_local_references_resolve_to_files(self):
        for page, parser in self.pages.items():
            for _, attrs, line in parser.elements:
                for attr in ("href", "src"):
                    if attr in attrs:
                        reference = attrs[attr]
                        target = local_target(page, reference)
                        if target is not None:
                            with self.subTest(page=page, line=line, attr=attr, reference=reference):
                                self.assertIn(target, self.files)

    def test_images_have_alt_attributes(self):
        for page, parser in self.pages.items():
            for tag, attrs, line in parser.elements:
                if tag == "img":
                    with self.subTest(page=page, line=line):
                        self.assertIsNotNone(attrs.get("alt"))

    def test_guide_languages(self):
        for page in ("gidsen/index.html", *(f"gidsen/{guide}/index.html" for guide in GUIDES)):
            with self.subTest(page=page):
                languages = {
                    attrs["data-lang-block"]
                    for _, attrs, _ in self.pages[page].elements
                    if "data-lang-block" in attrs
                }
                self.assertEqual(languages, LANGUAGES)

    def test_hardware_guide_content(self):
        for guide in GUIDES:
            page = f"gidsen/{guide}/index.html"
            with self.subTest(page=page):
                elements = self.pages[page].elements
                self.assertTrue(any(
                    tag == "table" and "comparison-table" in attrs.get("class", "").split()
                    for tag, attrs, _ in elements
                ), "missing comparison table")

                images = {
                    local_target(page, attrs["src"])
                    for tag, attrs, _ in elements
                    if tag == "img" and attrs.get("src")
                }
                guide_images = {
                    image for image in images
                    if image is not None and PurePosixPath(image).match("guide-*.jpg")
                }
                self.assertTrue(guide_images, "missing local guide image")
                for image in sorted(guide_images):
                    self.assertGreater((ROOT / image).stat().st_size, 10 * 1024, image)

                self.assertTrue(any(
                    tag == "a"
                    and "workshop-cta" in attrs.get("class", "").split()
                    and local_target(page, attrs.get("href")) == "offerte/index.html"
                    for tag, attrs, _ in elements
                ), "missing quote CTA")

    def test_sitemap_covers_all_html_pages(self):
        root = ET.parse(ROOT / "sitemap.xml").getroot()
        self.assertEqual(root.tag, f"{SITEMAP_NS}urlset")
        urls = []
        for entry in root:
            self.assertEqual(entry.tag, f"{SITEMAP_NS}url")
            locations = entry.findall(f"{SITEMAP_NS}loc")
            self.assertEqual(len(locations), 1)
            urls.append(locations[0].text)
        self.assertCountEqual(urls, [page_url(page) for page in self.pages])


if __name__ == "__main__":
    unittest.main()
