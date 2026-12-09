/* Universe — site behaviour. No dependencies. */
(function () {
  "use strict";

  var I18N = window.UNIVERSE_I18N || {};
  var LANG = "uk";
  var dict = I18N[LANG] || I18N.uk || {};

  /* ---------- helpers ---------- */
  function t(path) {
    var o = dict;
    var parts = path.split(".");
    for (var i = 0; i < parts.length; i++) {
      if (o == null) return path;
      o = o[parts[i]];
    }
    return o == null ? path : o;
  }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function svgEl(tag, attrs) {
    var n = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function eur(n) { return "€" + Math.round(n).toLocaleString("uk-UA"); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function safeUrl(u) { return typeof u === "string" && /^https?:\/\//i.test(u) ? u : ""; }
  function search(q) { return "https://tweakers.net/pricewatch/zoeken/?keyword=" + encodeURIComponent(q); }

  /* ---------- static i18n ---------- */
  function applyI18n() {
    document.documentElement.lang = t("meta.lang");
    document.title = t("meta.title");
    var md = $('meta[name="description"]');
    if (md) md.setAttribute("content", t("meta.description"));
    $$("[data-i18n]").forEach(function (n) { n.textContent = t(n.getAttribute("data-i18n")); });
    $$("[data-i18n-attr]").forEach(function (n) {
      n.getAttribute("data-i18n-attr").split(";").forEach(function (pair) {
        var i = pair.indexOf(":");
        n.setAttribute(pair.slice(0, i).trim(), t(pair.slice(i + 1).trim()));
      });
    });
  }

  /* ---------- fallback dataset (used on file:// or when fetch fails) ---------- */
  function P(category, name, price, q) {
    return { category: category, name: name, price: price, live: false, url: search(q || name) };
  }
  function tier(budget, scores, parts) { return { budget: budget, scores: scores, parts: parts }; }
  function S(a, b, c, d) { return { g1080: a, g1440: b, creative: c, office: d }; }

  var FALLBACK = {
    gaming: { min: 700, max: 3000, tiers: [
      tier(800, S(70, 38, 40, 78), [
        P("cpu", "AMD Ryzen 5 5600", 110), P("gpu", "Radeon RX 7600 8GB", 260),
        P("ram", "16 GB DDR4-3200 (2×8)", 40), P("ssd", "SSD 1 TB NVMe", 65),
        P("motherboard", "B550 (AM4), ATX", 95), P("psu", "550 W 80+ Bronze", 50),
        P("case", "ATX-корпус з вентиляцією", 55), P("cooler", "Башневий кулер 120 мм", 25)]),
      tier(1200, S(90, 62, 55, 85), [
        P("cpu", "AMD Ryzen 5 7600", 200), P("gpu", "GeForce RTX 5060 Ti 16GB", 460),
        P("ram", "32 GB DDR5-6000 (2×16)", 100), P("ssd", "SSD 1 TB NVMe Gen4", 70),
        P("motherboard", "B650 (AM5), ATX", 140), P("psu", "650 W 80+ Gold", 70),
        P("case", "ATX-корпус з вентиляцією", 70), P("cooler", "Башневий кулер 120 мм", 35)]),
      tier(1800, S(98, 85, 68, 92), [
        P("cpu", "AMD Ryzen 7 7800X3D", 380), P("gpu", "GeForce RTX 5070 Ti 16GB", 800),
        P("ram", "32 GB DDR5-6000 (2×16)", 105), P("ssd", "SSD 2 TB NVMe Gen4", 110),
        P("motherboard", "B650 (AM5), ATX", 150), P("psu", "750 W 80+ Gold", 90),
        P("case", "ATX-корпус з вентиляцією", 90), P("cooler", "Двобаштовий кулер", 40)]),
      tier(2800, S(100, 97, 82, 97), [
        P("cpu", "AMD Ryzen 7 9800X3D", 480), P("gpu", "GeForce RTX 5080 16GB", 1150),
        P("ram", "64 GB DDR5-6000 (2×32)", 220), P("ssd", "SSD 2 TB NVMe Gen4", 140),
        P("motherboard", "X870 (AM5), ATX", 260), P("psu", "850 W ATX 3.1 80+ Gold", 130),
        P("case", "Преміум ATX-корпус", 110), P("cooler", "Рідинне охолодження 360 мм", 110)])
    ] },
    workstation: { min: 1000, max: 4000, tiers: [
      tier(1000, S(60, 32, 55, 85), [
        P("cpu", "AMD Ryzen 7 5700X", 150), P("gpu", "Radeon RX 7600 XT 16GB", 330),
        P("ram", "32 GB DDR4-3200 (2×16)", 70), P("ssd", "SSD 1 TB NVMe", 65),
        P("motherboard", "B550 (AM4), ATX", 100), P("psu", "650 W 80+ Gold", 70),
        P("case", "ATX-корпус", 60), P("cooler", "Башневий кулер", 35)]),
      tier(1700, S(80, 55, 78, 92), [
        P("cpu", "AMD Ryzen 9 7900", 380), P("gpu", "GeForce RTX 5060 Ti 16GB", 460),
        P("ram", "64 GB DDR5-5600 (2×32)", 190), P("ssd", "SSD 2 TB NVMe Gen4", 110),
        P("motherboard", "B650 (AM5), ATX", 150), P("psu", "750 W 80+ Gold", 90),
        P("case", "ATX-корпус", 80), P("cooler", "Двобаштовий кулер", 45)]),
      tier(2600, S(92, 78, 90, 97), [
        P("cpu", "AMD Ryzen 9 9950X", 580), P("gpu", "GeForce RTX 5070 Ti 16GB", 800),
        P("ram", "64 GB DDR5-6000 (2×32)", 220), P("ssd", "SSD 2 TB NVMe Gen4", 140),
        P("motherboard", "X870 (AM5), ATX", 260), P("psu", "850 W ATX 3.1 80+ Gold", 130),
        P("case", "ATX-корпус", 90), P("cooler", "Рідинне охолодження 360 мм", 110)]),
      tier(4000, S(100, 96, 100, 100), [
        P("cpu", "AMD Ryzen 9 9950X3D", 700), P("gpu", "GeForce RTX 5090 32GB", 2300),
        P("ram", "128 GB DDR5-5600 (4×32)", 430), P("ssd", "SSD 4 TB NVMe Gen4", 280),
        P("motherboard", "X870E (AM5), ATX", 380), P("psu", "1200 W ATX 3.1 80+ Platinum", 240),
        P("case", "Преміум ATX-корпус", 130), P("cooler", "Рідинне охолодження 360 мм", 130)])
    ] },
    office: { min: 300, max: 900, tiers: [
      tier(350, S(12, 4, 15, 70), [
        P("cpu", "Intel Core i3-12100", 110), P("gpu", "Вбудована графіка (iGPU)", 0),
        P("ram", "8 GB DDR4-3200", 22), P("ssd", "SSD 256 GB NVMe", 28),
        P("motherboard", "H610 (LGA1700), mATX", 70), P("psu", "450 W 80+ Bronze", 40),
        P("case", "Компактний mATX-корпус", 45), P("cooler", "Боксовий кулер", 0)]),
      tier(550, S(20, 8, 30, 85), [
        P("cpu", "AMD Ryzen 5 8500G", 170), P("gpu", "Вбудована графіка (iGPU)", 0),
        P("ram", "16 GB DDR5-5600", 50), P("ssd", "SSD 512 GB NVMe", 40),
        P("motherboard", "A620 (AM5), mATX", 90), P("psu", "500 W 80+ Bronze", 45),
        P("case", "Тихий mATX-корпус", 55), P("cooler", "Боксовий кулер", 0)]),
      tier(700, S(28, 12, 42, 92), [
        P("cpu", "AMD Ryzen 7 8700G", 270), P("gpu", "Вбудована графіка (iGPU)", 0),
        P("ram", "32 GB DDR5-5600", 90), P("ssd", "SSD 1 TB NVMe", 65),
        P("motherboard", "B650 (AM5), mATX", 120), P("psu", "550 W 80+ Gold", 60),
        P("case", "Тихий mATX-корпус", 60), P("cooler", "Башневий кулер", 30)]),
      tier(900, S(32, 15, 50, 97), [
        P("cpu", "AMD Ryzen 7 8700G", 270), P("gpu", "Вбудована графіка (iGPU)", 0),
        P("ram", "32 GB DDR5-6000", 100), P("ssd", "SSD 2 TB NVMe", 110),
        P("motherboard", "B650 (AM5), ATX", 150), P("psu", "650 W 80+ Gold", 70),
        P("case", "Тихий ATX-корпус", 80), P("cooler", "Башневий кулер", 40)])
    ] },
    mini: { min: 400, max: 1500, tiers: [
      tier(450, S(15, 6, 22, 78), [
        P("cpu", "Intel Core i3-12100", 110), P("gpu", "Вбудована графіка (iGPU)", 0),
        P("ram", "16 GB DDR4 SO-DIMM", 45), P("ssd", "SSD 512 GB NVMe", 40),
        P("motherboard", "H610 mini-ITX", 95), P("psu", "Зовнішній блок живлення 120 W", 40),
        P("case", "Mini-ITX корпус", 70), P("cooler", "Низькопрофільний кулер", 25)]),
      tier(750, S(30, 14, 38, 90), [
        P("cpu", "AMD Ryzen 7 8700G", 270), P("gpu", "Вбудована графіка (iGPU)", 0),
        P("ram", "32 GB DDR5-5600", 90), P("ssd", "SSD 1 TB NVMe", 65),
        P("motherboard", "A620 mini-ITX (AM5)", 130), P("psu", "SFX 450 W 80+ Gold", 80),
        P("case", "Mini-ITX корпус", 80), P("cooler", "Низькопрофільний кулер", 35)]),
      tier(1100, S(72, 42, 50, 92), [
        P("cpu", "AMD Ryzen 5 7600", 200), P("gpu", "Radeon RX 7600 8GB (компактна)", 270),
        P("ram", "32 GB DDR5-6000", 100), P("ssd", "SSD 1 TB NVMe Gen4", 70),
        P("motherboard", "B650 mini-ITX (AM5)", 190), P("psu", "SFX 650 W 80+ Gold", 100),
        P("case", "Mini-ITX корпус з місцем під GPU", 100), P("cooler", "Низькопрофільний кулер", 40)]),
      tier(1500, S(92, 66, 62, 95), [
        P("cpu", "AMD Ryzen 7 7800X3D", 380), P("gpu", "GeForce RTX 5060 Ti 16GB (компактна)", 470),
        P("ram", "32 GB DDR5-6000", 105), P("ssd", "SSD 2 TB NVMe Gen4", 110),
        P("motherboard", "B650I mini-ITX (AM5)", 200), P("psu", "SFX 750 W 80+ Gold", 120),
        P("case", "Mini-ITX корпус з місцем під GPU", 110), P("cooler", "Рідинне охолодження 240 мм", 90)])
    ] }
  };

  /* ---------- normalising loaded data (tolerant to field naming) ---------- */
  var BUCKET_OF = { gpu: "gpu", cpu: "cpu", ram: "memory", ssd: "memory" };
  var BUCKETS = ["gpu", "cpu", "memory", "platform"];
  var BUCKET_COLORS = { gpu: "#1D4ED8", cpu: "#0F766E", memory: "#B45309", platform: "#64748B" };
  var TYPES = ["gaming", "workstation", "office", "mini"];

  function pick(o, keys) {
    for (var i = 0; i < keys.length; i++) if (o[keys[i]] != null) return o[keys[i]];
    return undefined;
  }
  function categoryKey(raw) {
    var s = String(raw || "").toLowerCase();
    if (/cool|кулер|охол/.test(s)) return "cooler";
    if (/gpu|video|graphic|vga|відеокарт/.test(s)) return "gpu";
    if (/cpu|proc|процес/.test(s)) return "cpu";
    if (/mother|mobo|board|мат/.test(s)) return "motherboard";
    if (/\bram\b|memory|dimm|пам/.test(s)) return "ram";
    if (/ssd|nvme|storage|disk|hdd|накоп/.test(s)) return "ssd";
    if (/psu_case/.test(s)) return "case";
    if (/psu|power|живл|\bбж\b/.test(s)) return "psu";
    if (/case|chassis|system|корпус/.test(s)) return "case";
    return "other";
  }
  function normScores(sc) {
    var out = { g1080: 0, g1440: 0, creative: 0, office: 0 };
    if (!sc || typeof sc !== "object") return out;
    var vals = [];
    Object.keys(sc).forEach(function (k) {
      var v = Number(sc[k]);
      if (isNaN(v)) return;
      vals.push(v);
      var key = /1080/.test(k) ? "g1080" : /1440|2k/i.test(k) ? "g1440" :
        /render|creat|work|edit|3d|video|монтаж/i.test(k) ? "creative" :
        /office|multi|daily|quiet|офіс/i.test(k) ? "office" : null;
      if (key) out[key] = v;
    });
    var scale = Math.max.apply(null, vals.concat([0])) <= 10 ? 10 : 1;
    Object.keys(out).forEach(function (k) { out[k] = clamp(out[k] * scale, 0, 100); });
    return out;
  }
  function normPart(p) {
    var src = String(pick(p, ["priceSource", "source", "price_source"]) || "");
    var live = p.live === true || p.is_live === true || /live/i.test(src);
    return {
      category: categoryKey(pick(p, ["category", "type", "slot", "kind"])),
      name: String(pick(p, ["name", "title", "model"]) || ""),
      price: Number(pick(p, ["estEur", "price", "price_eur", "price_nl", "eur"])) || 0,
      live: live,
      url: safeUrl(pick(p, ["url", "link", "store_url"])) || search(String(pick(p, ["name", "title", "model"]) || "")),
      store: pick(p, ["store", "shop"]) || ""
    };
  }
  function normProfile(raw) {
    if (!raw || typeof raw !== "object") return null;
    var list = pick(raw, ["tiers", "builds"]);
    if (!Array.isArray(list)) return null;
    var tiers = list.map(function (tr) {
      var parts = (Array.isArray(tr.parts) ? tr.parts : []).map(normPart);
      var sum = parts.reduce(function (a, p) { return a + p.price; }, 0);
      var budget = Number(pick(tr, ["budget", "budget_eur", "total", "price"])) || sum;
      return { budget: budget, label: tr.label || "", summary: tr.summary || "", scores: normScores(tr.scores), parts: parts };
    }).filter(function (tr) { return tr.budget > 0 && tr.parts.length; })
      .sort(function (a, b) { return a.budget - b.budget; });
    if (!tiers.length) return null;
    var min = Number(pick(raw, ["min", "minBudget"])) || Math.floor(tiers[0].budget / 50) * 50;
    var max = Number(pick(raw, ["max", "maxBudget"])) || Math.ceil(tiers[tiers.length - 1].budget / 50) * 50;
    if (max <= min) max = min + 50;
    return { min: min, max: max, defaultBudget: Number(raw.defaultBudget) || null, presets: Array.isArray(raw.presets) ? raw.presets.map(Number) : null, tiers: tiers };
  }
  function normalize(data) {
    var src = data && (data.profiles || data);
    if (Array.isArray(src)) {
      var map = {};
      src.forEach(function (item) { if (item && item.id) map[item.id] = item; });
      src = map;
    }
    var out = {};
    TYPES.forEach(function (k) {
      var p = src && normProfile(src[k]);
      if (p) out[k] = p;
    });
    return out;
  }

  /* ---------- state ---------- */
  var DB = normalize(FALLBACK);
  var state = { type: "gaming", budget: 1200, tierRef: null };
  var segs = {};      // bucket -> { bar, circle, pct, eur }
  var scoreEls = {};  // key -> { val, fill }

  var rangeEl = $("#budget-range");
  var outEl = $("#budget-out");
  var CIRC = 100;

  /* ---------- workbench building blocks ---------- */
  function buildTypeTabs() {
    var wrap = $("#type-tabs");
    wrap.textContent = "";
    TYPES.forEach(function (k) {
      var b = el("button", "type-card");
      b.type = "button";
      b.setAttribute("role", "radio");
      b.dataset.type = k;
      b.appendChild(el("strong", null, t("builder.types." + k + ".name")));
      b.appendChild(el("span", null, t("builder.types." + k + ".hint")));
      b.addEventListener("click", function () { setType(k); });
      wrap.appendChild(b);
    });
    wrap.addEventListener("keydown", function (e) {
      var i = TYPES.indexOf(state.type), d = 0;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") d = 1;
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") d = -1;
      if (!d) return;
      e.preventDefault();
      setType(TYPES[(i + d + TYPES.length) % TYPES.length], true);
    });
  }

  function buildDiagrams() {
    var stack = $("#stack"), legend = $("#legend"), donut = $("#donut");
    var donutTitle = $("#donut");
    donutTitle.setAttribute("aria-label", t("builder.donutLabel"));
    BUCKETS.forEach(function (k) {
      var bar = el("span");
      bar.style.background = BUCKET_COLORS[k];
      stack.appendChild(bar);

      var c = svgEl("circle", { "class": "donut-seg", cx: 21, cy: 21, r: 15.9155, stroke: BUCKET_COLORS[k],
        "stroke-dasharray": "0 " + CIRC, "stroke-dashoffset": 0 });
      donut.appendChild(c);

      var li = el("li");
      var sw = el("span", "sw"); sw.style.background = BUCKET_COLORS[k];
      var name = el("span", null, t("builder.buckets." + k));
      var pct = el("span", "pct", "0%");
      var amount = el("span", "eur", "€0");
      [sw, name, pct, amount].forEach(function (n) { li.appendChild(n); });
      legend.appendChild(li);
      segs[k] = { bar: bar, circle: c, pct: pct, eur: amount };
    });

    var list = $("#scores");
    ["g1080", "g1440", "creative", "office"].forEach(function (k) {
      var li = el("li");
      var head = el("div", "score-head");
      var val = el("b", null, "0%");
      head.appendChild(el("span", null, t("builder.scores." + k)));
      head.appendChild(val);
      var m = el("div", "meter");
      m.setAttribute("role", "presentation");
      var fill = el("i");
      m.appendChild(fill);
      li.appendChild(head); li.appendChild(m);
      list.appendChild(li);
      scoreEls[k] = { val: val, fill: fill };
    });
  }

  function bucketRatios(tr) {
    var sums = { gpu: 0, cpu: 0, memory: 0, platform: 0 }, total = 0;
    tr.parts.forEach(function (p) {
      sums[BUCKET_OF[p.category] || "platform"] += p.price;
      total += p.price;
    });
    BUCKETS.forEach(function (k) { sums[k] = total ? sums[k] / total : 0.25; });
    return sums;
  }

  function currentTier() {
    var tiers = DB[state.type].tiers, chosen = tiers[0];
    for (var i = 0; i < tiers.length; i++) if (tiers[i].budget <= state.budget) chosen = tiers[i];
    return chosen;
  }

  function updateDiagrams(tr) {
    var ratios = bucketRatios(tr), start = 0, summary = [];
    // integer percentages that sum to exactly 100
    var pcts = BUCKETS.map(function (k) { return Math.floor(ratios[k] * 100); });
    var rest = 100 - pcts.reduce(function (a, b) { return a + b; }, 0);
    BUCKETS.map(function (k, i) { return { i: i, f: ratios[k] * 100 - pcts[i] }; })
      .sort(function (a, b) { return b.f - a.f; })
      .slice(0, rest).forEach(function (x) { pcts[x.i]++; });
    // euro amounts sum to the budget
    var eurs = BUCKETS.map(function (k) { return Math.round(ratios[k] * state.budget); });
    var diff = state.budget - eurs.reduce(function (a, b) { return a + b; }, 0);
    eurs[eurs.indexOf(Math.max.apply(null, eurs))] += diff;

    BUCKETS.forEach(function (k, i) {
      var s = segs[k], share = ratios[k] * 100;
      s.bar.style.width = share + "%";
      var len = Math.max(0, share - (share > 1 ? 0.6 : 0));
      s.circle.setAttribute("stroke-dasharray", len.toFixed(3) + " " + (CIRC - len).toFixed(3));
      s.circle.setAttribute("stroke-dashoffset", (-start).toFixed(3));
      start += share;
      s.pct.textContent = pcts[i] + "%";
      s.eur.textContent = eur(eurs[i]);
      summary.push(t("builder.buckets." + k) + " " + pcts[i] + "%, " + eur(eurs[i]));
    });
    $("#stack").setAttribute("aria-label", t("builder.allocationLabel") + ": " + summary.join("; "));
    $("#donut").setAttribute("aria-label", t("builder.donutLabel") + " " + eur(state.budget));
    $("#donut-total").textContent = eur(state.budget);

    Object.keys(scoreEls).forEach(function (k) {
      var v = Math.round(tr.scores[k] || 0);
      scoreEls[k].fill.style.width = v + "%";
      scoreEls[k].val.textContent = v + "%";
    });
  }

  function renderTable(tr) {
    var body = $("#parts-body"), total = 0;
    body.textContent = "";
    tr.parts.forEach(function (p) {
      total += p.price;
      var row = el("tr");
      row.appendChild(el("th", null, t("builder.table.categories." + p.category)));
      row.lastChild.setAttribute("scope", "row");
      row.appendChild(el("td", null, p.name));

      var priceTd = el("td", "num");
      var box = el("div", "price-cell");
      box.appendChild(el("span", null, p.price ? eur(p.price) : "—"));
      var badge = el("span", "src" + (p.live ? " live" : ""), t(p.live ? "builder.table.live" : "builder.table.ref"));
      badge.title = t(p.live ? "builder.table.liveTitle" : "builder.table.refTitle");
      box.appendChild(badge);
      priceTd.appendChild(box);
      row.appendChild(priceTd);

      var storeTd = el("td");
      if (p.url) {
        var a = el("a", null, p.store ? String(p.store) : t("builder.table.storeLink"));
        a.href = p.url; a.target = "_blank"; a.rel = "noopener noreferrer";
        storeTd.appendChild(a);
      }
      row.appendChild(storeTd);
      body.appendChild(row);
    });
    $("#parts-total").textContent = eur(total);
    $("#tier-budget").textContent = eur(tr.budget);
  }

  function update() {
    var prof = DB[state.type];
    state.budget = clamp(state.budget, prof.min, prof.max);
    rangeEl.value = state.budget;
    outEl.textContent = eur(state.budget);
    rangeEl.setAttribute("aria-valuetext", eur(state.budget));
    $$(".chip", $("#presets")).forEach(function (c) {
      c.setAttribute("aria-pressed", String(Number(c.dataset.value) === state.budget));
    });
    var tr = currentTier();
    if (tr !== state.tierRef) { state.tierRef = tr; renderTable(tr); }
    updateDiagrams(tr);
    syncForm();
  }

  function buildPresets() {
    var prof = DB[state.type], box = $("#presets"), vals = prof.presets;
    if (!vals || !vals.length) {
      vals = [];
      for (var i = 0; i < 5; i++) {
        var raw = prof.min + (prof.max - prof.min) * (i / 4);
        vals.push(Math.round(raw / 100) * 100 || prof.min);
      }
    }
    vals = vals.map(function (v) { return clamp(Math.round(v / 50) * 50, prof.min, prof.max); })
      .filter(function (v, i, a) { return a.indexOf(v) === i; });
    box.textContent = "";
    vals.forEach(function (v) {
      var b = el("button", "chip", eur(v));
      b.type = "button"; b.dataset.value = v;
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", function () { state.budget = v; update(); });
      box.appendChild(b);
    });
  }

  function setType(k, focus) {
    if (!DB[k]) return;
    state.type = k;
    var prof = DB[k];
    rangeEl.min = prof.min; rangeEl.max = prof.max; rangeEl.step = 50;
    $("#range-min").textContent = eur(prof.min);
    $("#range-max").textContent = eur(prof.max);
    $$(".type-card").forEach(function (c) {
      var on = c.dataset.type === k;
      c.setAttribute("aria-checked", String(on));
      c.tabIndex = on ? 0 : -1;
      if (on && focus) c.focus();
    });
    state.tierRef = null;
    buildPresets();
    update();
  }

  /* ---------- request form ---------- */
  var form = $("#request-form");
  var mode = "build";

  function fillTypeSelect() {
    var sel = $("#f-type");
    sel.textContent = "";
    TYPES.forEach(function (k) {
      var o = el("option", null, t("builder.types." + k + ".name"));
      o.value = t("builder.types." + k + ".name");
      o.dataset.type = k;
      sel.appendChild(o);
    });
  }

  function syncForm() {
    // keep the (not yet touched) build fields in line with the workbench
    if (form.dataset.touched) return;
    var sel = $("#f-type");
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].dataset.type === state.type) sel.selectedIndex = i;
    $("#f-budget").value = state.budget;
  }

  function updateMailto() {
    var lines = [t("contact.mailtoGreeting"), ""];
    if (mode === "build") {
      lines.push(t("builder.prefillType") + ": " + $("#f-type").value);
      lines.push(t("builder.prefillBudget") + ": " + $("#f-budget").value);
    }
    var city = $("#f-city").value.trim();
    if (city) lines.push(t("contact.fields.city") + ": " + city);
    lines.push("", $("#f-message").value);
    var name = $("#f-name").value.trim();
    if (name) lines.push("", name);
    var body = lines.join("\r\n").slice(0, 1500);
    $("#mailto-link").href = "mailto:lebkoding2@gmail.com?subject=" +
      encodeURIComponent(t("contact.subjects." + mode)) + "&body=" + encodeURIComponent(body);
  }

  function setMode(m, focusTab) {
    mode = m;
    form.dataset.mode = m;
    $$("#mode-tabs [role=tab]").forEach(function (tab) {
      var on = tab.dataset.mode === m;
      tab.setAttribute("aria-selected", String(on));
      tab.tabIndex = on ? 0 : -1;
      if (on) form.setAttribute("aria-labelledby", tab.id);
      if (on && focusTab) tab.focus();
    });
    $("#f-subject").value = t("contact.subjects." + m);
    $("#f-mode").value = t("contact.modes." + m);
    $("#f-message-label").textContent = t("contact.fields.message." + m);
    updateMailto();
  }

  function initForm() {
    fillTypeSelect();
    var tabs = $("#mode-tabs");
    tabs.addEventListener("click", function (e) {
      var b = e.target.closest("[role=tab]");
      if (b) setMode(b.dataset.mode);
    });
    tabs.addEventListener("keydown", function (e) {
      var order = ["build", "repair", "buyback"], i = order.indexOf(mode), d = 0;
      if (e.key === "ArrowRight") d = 1;
      if (e.key === "ArrowLeft") d = -1;
      if (!d) return;
      e.preventDefault();
      setMode(order[(i + d + order.length) % order.length], true);
    });
    form.addEventListener("input", function (e) {
      if (e.target.id === "f-type" || e.target.id === "f-budget") form.dataset.touched = "1";
      updateMailto();
    });
    $$("[data-mode]", $(".grid3")).forEach(function (b) {
      b.addEventListener("click", function () {
        setMode(b.dataset.mode);
        goToForm();
      });
    });
    $("#cta-quote").addEventListener("click", prefillFromBuild);
    setMode("build");
  }

  function goToForm() {
    $("#contact").scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(function () { $("#f-name").focus({ preventScroll: true }); }, 450);
  }

  function prefillFromBuild() {
    var tr = currentTier();
    var typeName = t("builder.types." + state.type + ".name");
    setMode("build");
    form.dataset.touched = "1";
    var sel = $("#f-type");
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].dataset.type === state.type) sel.selectedIndex = i;
    $("#f-budget").value = state.budget;
    var lines = [t("builder.prefillHead"),
      t("builder.prefillType") + ": " + typeName,
      t("builder.prefillBudget") + ": " + eur(state.budget),
      "", t("builder.prefillParts") + ":"];
    tr.parts.forEach(function (p) {
      lines.push("- " + t("builder.table.categories." + p.category) + ": " + p.name + (p.price ? " (~" + eur(p.price) + ")" : ""));
    });
    $("#f-message").value = lines.join("\n");
    updateMailto();
    goToForm();
  }

  /* ---------- legal dialogs ---------- */
  function initDialogs() {
    $$("dialog.dlg").forEach(function (d) {
      var key = d.dataset.legal;
      $("h2", d).textContent = t("legal." + key + ".title");
      var body = $(".dlg-body", d);
      (t("legal." + key + ".body") || []).forEach(function (para) { body.appendChild(el("p", null, para)); });
      $(".dlg-close", d).addEventListener("click", function () { d.close(); });
      d.addEventListener("click", function (e) { if (e.target === d) d.close(); });
    });
    $$("[data-dialog]").forEach(function (b) {
      b.addEventListener("click", function () {
        var d = document.getElementById(b.dataset.dialog);
        if (d && typeof d.showModal === "function") d.showModal();
      });
    });
  }

  /* ---------- data loading ---------- */
  function loadData() {
    if (location.protocol === "file:" || typeof fetch !== "function") return Promise.resolve();
    return fetch("./data/builds.json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (json) {
        var loaded = normalize(json);
        Object.keys(loaded).forEach(function (k) { DB[k] = loaded[k]; });
      })
      .catch(function () { /* keep inline fallback */ });
  }

  /* ---------- init ---------- */
  function init() {
    applyI18n();
    buildTypeTabs();
    buildDiagrams();
    initDialogs();
    initForm();
    rangeEl.addEventListener("input", function () { state.budget = Number(rangeEl.value); update(); });
    setType("gaming");
    loadData().then(function () {
      var prev = state.budget;
      setType(state.type);
      state.budget = prev;
      update();
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
