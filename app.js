/* Universe v2 — site behaviour. No dependencies. */
(function () {
  "use strict";

  var I18N = window.UNIVERSE_I18N || {};
  var LANGS = ["nl", "en", "uk"];
  var DEFAULT_LANG = "nl";
  var STORE_KEY = "universe_lang";

  function normLang(v) {
    v = String(v || "").toLowerCase().slice(0, 2);
    if (v === "ua") v = "uk";
    return LANGS.indexOf(v) >= 0 && I18N[v] ? v : null;
  }
  // priority: ?lang= query  >  localStorage  >  default (nl)
  function pickLang() {
    var q = null, saved = null;
    try { q = normLang(new URLSearchParams(location.search).get("lang")); } catch (e) { /* old browser */ }
    if (q) return q;
    try { saved = normLang(localStorage.getItem(STORE_KEY)); } catch (e) { /* storage blocked */ }
    return saved || DEFAULT_LANG;
  }

  var LANG = pickLang();
  var dict = I18N[LANG] || I18N[DEFAULT_LANG] || {};

  var EMAIL = "lebkoding2@gmail.com";
  var VIEWS = ["home", "builder", "services", "contact"];
  var TYPES = ["gaming", "workstation", "office", "mini"];
  var BUCKETS = ["gpu", "cpu", "memory_storage", "platform"];
  var SCORE_KEYS = ["gaming1080", "gaming1440", "work", "quiet"];
  var CIRC = 100; // donut circumference in stroke units (r = 100 / 2π)

  /* ---------- helpers ---------- */
  function t(path, vars) {
    var o = dict, parts = path.split(".");
    for (var i = 0; i < parts.length; i++) {
      if (o == null) return path;
      o = o[parts[i]];
    }
    if (o == null) return path;
    if (vars && typeof o === "string") {
      o = o.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
    }
    return o;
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
  function eur(n) {
    var sep = t("meta.thousands");
    return "€" + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep === "meta.thousands" ? " " : sep);
  }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function safeUrl(u) { return typeof u === "string" && /^https?:\/\//i.test(u) ? u : ""; }
  function search(q) { return "https://tweakers.net/pricewatch/zoeken/?keyword=" + encodeURIComponent(q); }
  function fmtDate(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || ""));
    var sep = t("meta.dateSep");
    if (sep === "meta.dateSep") sep = ".";
    return m ? m[3] + sep + m[2] + sep + m[1] : String(s || "");
  }

  /* The dataset still carries Ukrainian fragments inside some part names
     ("(у комплекті)", "низькопрофільний кулер"). Localise them for display and
     strip them from store search queries so no Ukrainian leaks into nl / en. */
  function localName(name) {
    return String(name)
      .replace(/\(у комплекті з CPU\)/g, "(" + t("builder.table.bundledCpu") + ")")
      .replace(/\(у комплекті\)/g, "(" + t("builder.table.bundled") + ")")
      .replace(/низькопрофільний кулер/g, t("builder.table.lowProfileCooler"));
  }
  function searchName(name) {
    return String(name)
      .replace(/\s*\(у комплекті( з CPU)?\)/g, "")
      .replace(/\s*\+\s*низькопрофільний кулер/g, "");
  }
  function tierText(tr) {
    var c = dict.tierCopy && dict.tierCopy[tr.key];
    return { label: (c && c.label) || tr.label, summary: (c && c.summary) || tr.summary };
  }
  function reflow(node) { return node.getBoundingClientRect(); }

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
        if (i > 0) n.setAttribute(pair.slice(0, i).trim(), t(pair.slice(i + 1).trim()));
      });
    });
  }

  /* ---------- allocation helper (shared by fallback + normaliser) ---------- */
  var BUCKET_OF = { gpu: "gpu", cpu: "cpu", ram: "memory_storage", ssd: "memory_storage" };
  function deriveAllocation(parts) {
    var eurs = { gpu: 0, cpu: 0, memory_storage: 0, platform: 0 }, total = 0;
    parts.forEach(function (p) {
      eurs[BUCKET_OF[p.slot] || "platform"] += p.estEur;
      total += p.estEur;
    });
    var raw = BUCKETS.map(function (k) { return total ? (eurs[k] / total) * 100 : 0; });
    var pcts = raw.map(Math.floor);
    var rest = total ? 100 - pcts.reduce(function (a, b) { return a + b; }, 0) : 0;
    raw.map(function (v, i) { return { i: i, f: v - pcts[i] }; })
      .sort(function (a, b) { return b.f - a.f; })
      .slice(0, rest).forEach(function (x) { pcts[x.i]++; });
    return BUCKETS.map(function (k, i) { return { key: k, pct: pcts[i], eur: eurs[k] }; });
  }

  /* ---------- inline fallback dataset (same schema as data/builds.json) ----------
     Used on file:// or when fetch fails. Prices are market references, never "live". */
  function fp(slot, name, eurVal, shop) {
    return { slot: slot, partKey: null, name: name, estEur: eurVal, shop: shop || "Tweakers Pricewatch", url: search(name), priceSource: "market_ref" };
  }
  function fs(a, b, c, d) { return { gaming1080: a, gaming1440: b, work: c, quiet: d }; }
  function ft(budget, label, summary, scores, parts) {
    return { budget: budget, label: label, summary: summary, scores: scores, parts: parts, allocation: deriveAllocation(parts) };
  }
  var UNI_PSU = "Corsair CX550 + Montech AIR 903 Base";
  var UNI_PSU2 = "Corsair RM750e + Montech AIR 903 Base + Arctic Freezer 36";
  var UNI_PSU3 = "Corsair RM850e + Montech AIR 903 Base + Thermalright Phantom Spirit 120 SE";
  var DDR4_32 = "G.Skill Aegis DDR4-3200 32 GB (2×16 GB)";
  var DDR4_16 = "G.Skill Aegis DDR4-3200 16 GB (2×8 GB)";
  var NV3 = "Kingston NV3 1 TB NVMe";
  var IGPU = "Intel UHD Graphics 730 (у комплекті з CPU)";

  var FALLBACK = {
    updatedAt: null,
    currency: "EUR",
    profiles: [
      { id: "gaming", minBudget: 650, maxBudget: 2500, defaultBudget: 1200, tiers: [
        ft(700, "Старт у 1080p", "Підходить для кіберспорту у 1080p і невимогливих ігор на помірних налаштуваннях.", fs(48, 26, 40, 73), [
          fp("cpu", "AMD Ryzen 5 5600 Boxed", 138), fp("gpu", "ASRock Intel Arc A380 Challenger ITX 6 GB OC", 170),
          fp("ram", DDR4_16, 125), fp("ssd", "Lexar NM620 512 GB NVMe", 89),
          fp("mobo", "ASRock B550M-HDV", 75), fp("psu_case", UNI_PSU, 125)]),
        ft(1200, "Швидкі 1080p", "Дає високу частоту кадрів у 1080p і дозволяє грати у 1440p з масштабуванням.", fs(83, 64, 59, 67), [
          fp("cpu", "AMD Ryzen 5 5600 Boxed", 138), fp("gpu", "GeForce RTX 5060 8 GB", 539),
          fp("ram", DDR4_32, 255), fp("ssd", NV3, 155),
          fp("mobo", "ASRock B550M-HDV", 75), fp("psu_case", UNI_PSU, 125)]),
        ft(1950, "Швидкі 1440p", "Підходить для монітора з високою частотою оновлення у 1440p та вибіркових ігор у 4K.", fs(94, 90, 70, 61), [
          fp("cpu", "AMD Ryzen 5 9600X", 193), fp("gpu", "Radeon RX 9070 16 GB", 949),
          fp("ram", "Crucial DDR5-4800 16 GB (1×16 GB) CT16G48C40U5", 290), fp("ssd", NV3, 155),
          fp("mobo", "ASRock B850M Pro RS", 130), fp("psu_case", UNI_PSU2, 185)])
      ] },
      { id: "workstation", minBudget: 800, maxBudget: 2500, defaultBudget: 1400, tiers: [
        ft(1150, "Монтаж із проксі", "Прискорює ефекти у відеоредакторі й дозволяє монтувати матеріал 4K із проксі.", fs(70, 50, 70, 71), [
          fp("cpu", "Intel Core i5-14400 Boxed", 190), fp("gpu", "GeForce RTX 4060 8 GB", 336),
          fp("ram", DDR4_32, 255), fp("ssd", NV3, 155),
          fp("mobo", "ASUS Prime B760-Plus D4", 120), fp("psu_case", UNI_PSU, 125)]),
        ft(1900, "Великі сцени 3D", "Відеопам’ять обсягом 16 ГБ вміщує складніші сцени Blender і важчі ефекти в 4K.", fs(89, 76, 91, 62), [
          fp("cpu", "Intel Core i7-14700 Boxed", 349), fp("gpu", "ASUS Dual GeForce RTX 5060 Ti 16 GB OC", 820),
          fp("ram", DDR4_32, 255), fp("ssd", "Samsung 990 PRO 1 TB NVMe", 229),
          fp("mobo", "ASUS Prime B760-Plus D4", 120), fp("psu_case", UNI_PSU3, 205)])
      ] },
      { id: "office", minBudget: 450, maxBudget: 1100, defaultBudget: 650, tiers: [
        ft(650, "Офіс щодня", "Витримує браузер із багатьма вкладками, відеозустрічі та роботу з таблицями.", fs(17, 8, 48, 83), [
          fp("cpu", "Intel Core i5-12400 Boxed", 179), fp("gpu", IGPU, 0),
          fp("ram", DDR4_16, 125), fp("ssd", NV3, 155),
          fp("mobo", "MSI PRO H610M-E DDR4", 69), fp("psu_case", "be quiet! System Power 11 450 W + Aerocool CS-103", 90)]),
        ft(850, "Великі таблиці", "Дає змогу одночасно працювати з великими таблицями, звітами й десятками вкладок.", fs(19, 9, 59, 86), [
          fp("cpu", "Intel Core i5-14400 Boxed", 190), fp("gpu", IGPU, 0),
          fp("ram", DDR4_32, 255), fp("ssd", NV3, 155),
          fp("mobo", "ASUS Prime B760-Plus D4", 120), fp("psu_case", UNI_PSU, 125)])
      ] },
      { id: "mini", minBudget: 450, maxBudget: 1200, defaultBudget: 750, tiers: [
        ft(650, "Компактний офіс", "Працює з багатьма вкладками й офісними програмами та підходить для легких ігор.", fs(30, 14, 45, 80), [
          fp("system", "ASRock DeskMini X300/2.5G + низькопрофільний кулер", 185), fp("cpu", "AMD Ryzen 5 5500GT Boxed", 175),
          fp("ram", "Kingston Fury Impact DDR4-3200 SO-DIMM 16 GB (2×8 GB)", 140), fp("ssd", NV3, 155)]),
        ft(850, "Міні для багатозадачності", "Вісім ядер допомагають у багатозадачності, а два мережеві порти дають змогу підключити дві мережі.", fs(27, 13, 54, 86), [
          fp("system", "Acer Revo Box RB102-BARR (16 GB / 512 GB)", 704), fp("cpu", "AMD Ryzen 7 7730U (у комплекті)", 0),
          fp("ram", "16 GB DDR4 SO-DIMM (у комплекті)", 0), fp("ssd", "512 GB NVMe SSD (у комплекті)", 0)])
      ] }
    ]
  };

  /* ---------- data normalisation ---------- */
  function normPart(p) {
    var name = String(p.name || "");
    return {
      slot: String(p.slot || "other"),
      name: name,
      price: num(p.estEur),
      live: p.priceSource === "live_nl",
      shop: p.shop ? String(p.shop) : "",
      url: /tweakers\.net\/pricewatch\/zoeken/.test(String(p.url || "")) ? search(searchName(name)) : (safeUrl(p.url) || search(searchName(name)))
    };
  }
  function normTier(tr, pid) {
    if (!tr || !Array.isArray(tr.parts) || !tr.parts.length) return null;
    var parts = tr.parts.map(normPart);
    var sum = parts.reduce(function (a, p) { return a + p.price; }, 0);
    var budget = num(tr.budget) || sum;
    if (budget <= 0) return null;
    var scores = {};
    SCORE_KEYS.forEach(function (k) { scores[k] = clamp(num(tr.scores && tr.scores[k]), 0, 100); });
    var alloc = {};
    var rawAlloc = Array.isArray(tr.allocation) ? tr.allocation : deriveAllocation(tr.parts.map(function (p) { return { slot: p.slot, estEur: num(p.estEur) }; }));
    rawAlloc.forEach(function (a) { if (a && a.key) alloc[a.key] = { pct: clamp(num(a.pct), 0, 100), eur: num(a.eur) }; });
    return { key: pid + ":" + budget, budget: budget, label: String(tr.label || ""), summary: String(tr.summary || ""), scores: scores, parts: parts, total: sum, alloc: alloc };
  }
  function normalize(json) {
    var list = json && Array.isArray(json.profiles) ? json.profiles : [];
    var db = {};
    list.forEach(function (p) {
      if (!p || TYPES.indexOf(p.id) < 0 || !Array.isArray(p.tiers)) return;
      var tiers = p.tiers.map(function (x) { return normTier(x, p.id); }).filter(Boolean).sort(function (a, b) { return a.budget - b.budget; });
      if (!tiers.length) return;
      var min = num(p.minBudget) || tiers[0].budget;
      var max = num(p.maxBudget) || tiers[tiers.length - 1].budget;
      if (max <= min) max = min + 50;
      db[p.id] = { id: p.id, min: min, max: max, def: clamp(num(p.defaultBudget) || tiers[0].budget, min, max), tiers: tiers };
    });
    return db;
  }

  /* ---------- state ---------- */
  var DB = normalize(FALLBACK);
  var META = { updatedAt: FALLBACK.updatedAt };
  var state = { type: "gaming", budget: 1200, tierRef: null };
  var current = null;      // active view
  var segs = {};           // bucket -> { bar, circle, pct, eur }
  var capEls = {};         // key -> { val, fill }

  var rangeEl = $("#budget-range");
  var outEl = $("#budget-out");

  /* ---------- router ---------- */
  function viewFromHash() {
    var h = location.hash.replace(/^#/, "");
    return VIEWS.indexOf(h) >= 0 ? h : null;
  }

  function updateHeaderCta() {
    var cta = $("#header-cta");
    if (current === "builder") {
      cta.textContent = t("nav.ctaContact");
      cta.setAttribute("href", "#contact");
    } else {
      cta.textContent = t("nav.ctaBuilder");
      cta.setAttribute("href", "#builder");
    }
  }

  function show(view, focus) {
    VIEWS.forEach(function (v) {
      var s = $("#view-" + v);
      if (v === view) {
        s.hidden = false;
        s.classList.remove("is-entering");
        reflow(s);
        s.classList.add("is-entering");
      } else {
        s.hidden = true;
        s.classList.remove("is-entering");
      }
    });
    $$("[data-route]").forEach(function (a) {
      if (a.dataset.route === view && a.closest("#nav")) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    current = view;
    updateHeaderCta();
    window.scrollTo(0, 0);
    if (view === "builder") renderBuilder(true);
    if (focus) {
      var h = $("#view-" + view + " h1");
      if (h) h.focus({ preventScroll: true });
    }
  }

  function go(view) {
    if (location.hash === "#" + view) show(view, true);
    else location.hash = "#" + view;
  }

  function initRouter() {
    window.addEventListener("hashchange", function () {
      var v = viewFromHash() || "home";
      if (v !== current) show(v, true);
    });
    show(viewFromHash() || "home", false);

    var header = $("#site-header");
    function onScroll() { header.classList.toggle("is-scrolled", window.scrollY > 4); }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    // home showcase cards open the builder with a preset
    $$("[data-preset-type]").forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        openBuilder(a.dataset.presetType, Number(a.dataset.presetBudget));
      });
    });
    // buttons that open the contact view on a specific tab
    $$("[data-open-contact]").forEach(function (b) {
      b.addEventListener("click", function () { openContact(b.dataset.openContact); });
    });
    // buy-back chips prefill the form
    $$("[data-buy-chip]").forEach(function (b) {
      b.addEventListener("click", function () { addBuybackItem(b.textContent); });
    });
  }

  function openBuilder(type, budget) {
    setType(type, budget);
    go("builder");
  }
  function openContact(mode) {
    setMode(mode);
    go("contact");
  }

  /* ---------- builder: static parts ---------- */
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
      setType(TYPES[(i + d + TYPES.length) % TYPES.length], undefined, true);
    });
  }

  function buildDiagrams() {
    var stack = $("#stack"), legend = $("#legend"), donut = $("#donut");
    BUCKETS.forEach(function (k) {
      var bar = el("span", "b-" + k);
      stack.appendChild(bar);

      var c = svgEl("circle", {
        "class": "donut-seg b-" + k, cx: 21, cy: 21, r: 15.9155,
        "stroke-dasharray": "0 " + CIRC, "stroke-dashoffset": 0
      });
      donut.appendChild(c);

      var li = el("li", "b-" + k);
      var pct = el("span", "pct", "0%");
      var amount = el("span", "eur", eur(0));
      var bucketLabel = el("span", null, t("builder.buckets." + k));
      [el("span", "sw"), bucketLabel, pct, amount].forEach(function (n) { li.appendChild(n); });
      legend.appendChild(li);
      segs[k] = { bar: bar, circle: c, pct: pct, eur: amount, label: bucketLabel };
    });

    var list = $("#caps");
    SCORE_KEYS.forEach(function (k) {
      var li = el("li");
      var head = el("div", "cap-head");
      var val = el("b", "num", "0%");
      var capLabel = el("span", null, t("builder.caps." + k));
      head.appendChild(capLabel);
      head.appendChild(val);
      var m = el("div", "meter");
      m.setAttribute("role", "presentation");
      var fill = el("i");
      m.appendChild(fill);
      li.appendChild(head); li.appendChild(m);
      list.appendChild(li);
      capEls[k] = { val: val, fill: fill, label: capLabel };
    });
  }

  /* ---------- builder: rendering ---------- */
  function currentTier() {
    var tiers = DB[state.type].tiers, chosen = tiers[0];
    for (var i = 0; i < tiers.length; i++) if (tiers[i].budget <= state.budget) chosen = tiers[i];
    return chosen;
  }

  function resetVisuals() {
    BUCKETS.forEach(function (k) {
      segs[k].bar.style.width = "0%";
      segs[k].circle.setAttribute("stroke-dasharray", "0 " + CIRC);
      segs[k].circle.setAttribute("stroke-dashoffset", "0");
    });
    SCORE_KEYS.forEach(function (k) { capEls[k].fill.style.transform = "scaleX(0)"; });
  }

  // Restart the SVG / bar animations from zero each time the builder view opens.
  function renderBuilder(fresh) {
    if (fresh) {
      resetVisuals();
      reflow($("#donut"));
      requestAnimationFrame(function () { updateDiagrams(currentTier()); });
    } else {
      updateDiagrams(currentTier());
    }
  }

  function updateDiagrams(tr) {
    var start = 0, summary = [];
    BUCKETS.forEach(function (k) {
      var a = tr.alloc[k] || { pct: 0, eur: 0 }, s = segs[k];
      var share = Math.min(a.pct, CIRC - start);
      s.bar.style.width = a.pct + "%";
      var len = Math.max(0, share - (share > 2 ? 0.5 : 0));
      s.circle.setAttribute("stroke-dasharray", len.toFixed(3) + " " + (CIRC - len).toFixed(3));
      s.circle.setAttribute("stroke-dashoffset", (-start).toFixed(3));
      start += share;
      s.pct.textContent = a.pct + "%";
      s.eur.textContent = eur(a.eur);
      summary.push(t("builder.buckets." + k) + " " + a.pct + "%, " + eur(a.eur));
    });
    $("#stack").setAttribute("aria-label", t("builder.allocationLabel") + ": " + summary.join("; "));
    $("#donut").setAttribute("aria-label", t("builder.donutLabel") + " " + eur(state.budget) + ". " + summary.join("; "));
    $("#donut-total").textContent = eur(state.budget);

    SCORE_KEYS.forEach(function (k) {
      var v = Math.round(tr.scores[k] || 0);
      capEls[k].fill.style.transform = "scaleX(" + v / 100 + ")";
      capEls[k].val.textContent = v + "%";
    });
  }

  function renderTier(tr) {
    var copy = tierText(tr);
    $("#tier-label").textContent = copy.label;
    $("#tier-budget").textContent = t("builder.tierBudget", { budget: eur(tr.budget) });
    $("#tier-summary").textContent = copy.summary;

    var priced = tr.parts.filter(function (p) { return p.price > 0; });
    var live = priced.filter(function (p) { return p.live; }).length;
    var upd = $("#pill-updated"), cnt = $("#pill-live");
    upd.hidden = !META.updatedAt;
    if (META.updatedAt) upd.textContent = t("builder.updated", { date: fmtDate(META.updatedAt) });
    cnt.hidden = !live;
    if (live) cnt.textContent = t("builder.liveCount", { n: live, m: priced.length });

    var body = $("#parts-body");
    body.textContent = "";
    tr.parts.forEach(function (p, i) {
      var row = el("tr");
      row.style.animationDelay = i * 30 + "ms";
      var th = el("th", null, t("builder.table.slots." + (dict.builder.table.slots[p.slot] ? p.slot : "other")));
      th.setAttribute("scope", "row");
      row.appendChild(th);
      row.appendChild(el("td", null, localName(p.name)));

      var priceTd = el("td", "num");
      var box = el("div", "price-cell");
      box.appendChild(el("span", "amount", p.price ? eur(p.price) : t("builder.table.included")));
      if (p.price) {
        var badge = el("span", "src" + (p.live ? " live" : ""), t(p.live ? "builder.table.live" : "builder.table.ref"));
        badge.title = t(p.live ? "builder.table.liveTitle" : "builder.table.refTitle");
        box.appendChild(badge);
      }
      priceTd.appendChild(box);
      row.appendChild(priceTd);

      var storeTd = el("td");
      if (p.url) {
        var a = el("a", null, p.shop || t("builder.table.storeLink"));
        a.href = p.url; a.target = "_blank"; a.rel = "noopener noreferrer";
        storeTd.appendChild(a);
      }
      row.appendChild(storeTd);
      body.appendChild(row);
    });
    $("#parts-total").textContent = eur(tr.total);
  }

  function update() {
    var prof = DB[state.type];
    state.budget = clamp(state.budget, prof.min, prof.max);
    rangeEl.value = state.budget;
    rangeEl.style.setProperty("--fill", ((state.budget - prof.min) / (prof.max - prof.min)) * 100 + "%");
    outEl.textContent = eur(state.budget);
    rangeEl.setAttribute("aria-valuetext", eur(state.budget));
    $$(".chip", $("#presets")).forEach(function (c) {
      c.setAttribute("aria-pressed", String(Number(c.dataset.value) === state.budget));
    });
    var tr = currentTier();
    if (tr !== state.tierRef) { state.tierRef = tr; renderTier(tr); }
    if (current === "builder") updateDiagrams(tr);
    syncForm();
  }

  function buildPresets() {
    var prof = DB[state.type], box = $("#presets"), tiers = prof.tiers, vals = [];
    var n = tiers.length;
    if (n <= 5) vals = tiers.map(function (x) { return x.budget; });
    else for (var i = 0; i < 5; i++) vals.push(tiers[Math.round(i * (n - 1) / 4)].budget);
    vals = vals.map(function (v) { return clamp(v, prof.min, prof.max); })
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

  function setType(k, budget, focus) {
    if (!DB[k]) return;
    state.type = k;
    var prof = DB[k];
    if (budget != null && !isNaN(budget)) state.budget = budget;
    state.budget = clamp(state.budget, prof.min, prof.max);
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
    var keep = sel.selectedOptions && sel.selectedOptions[0] ? sel.selectedOptions[0].dataset.type : null;
    sel.textContent = "";
    TYPES.forEach(function (k) {
      var o = el("option", null, t("builder.types." + k + ".name"));
      o.value = t("builder.types." + k + ".name");
      o.dataset.type = k;
      if (k === keep) o.selected = true;
      sel.appendChild(o);
    });
  }

  function selectFormType(k) {
    var sel = $("#f-type");
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].dataset.type === k) sel.selectedIndex = i;
  }

  function syncForm() {
    // keep the (not yet touched) build fields in line with the builder
    if (form.dataset.touched) return;
    selectFormType(state.type);
    $("#f-budget").value = state.budget;
    updateMailto();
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
    var body = Array.from(lines.join("\r\n")).slice(0, 1500).join("");
    $("#mailto-link").href = "mailto:" + EMAIL + "?subject=" +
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
    $("#f-type").disabled = m !== "build";
    $("#f-budget").disabled = m !== "build";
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
    $("#cta-quote").addEventListener("click", prefillFromBuild);
    setMode("build");
  }

  function prefillFromBuild() {
    var tr = currentTier();
    setMode("build");
    form.dataset.touched = "1";
    selectFormType(state.type);
    $("#f-budget").value = state.budget;
    var lines = [t("builder.prefillHead"),
      t("builder.prefillType") + ": " + t("builder.types." + state.type + ".name"),
      t("builder.prefillBudget") + ": " + eur(state.budget),
      "", t("builder.prefillParts") + " (" + tierText(tr).label + "):"];
    tr.parts.forEach(function (p) {
      var slot = t("builder.table.slots." + (dict.builder.table.slots[p.slot] ? p.slot : "other"));
      lines.push("- " + slot + ": " + localName(p.name) +(p.price ? " (~" + eur(p.price) + ")" : ""));
    });
    lines.push("", t("builder.prefillTotal") + ": " + eur(tr.total));
    $("#f-message").value = lines.join("\n");
    updateMailto();
    go("contact");
  }

  function addBuybackItem(text) {
    setMode("buyback");
    var box = $("#f-message"), val = box.value;
    var head = t("services.buyback.prefillHead");
    if (val.indexOf(t("builder.prefillHead")) === 0) val = "";
    var line = "- " + text;
    if (val.indexOf(line) < 0) {
      if (!val.trim()) val = head;
      box.value = val.replace(/\s+$/, "") + "\n" + line + "\n";
    }
    updateMailto();
    go("contact");
  }

  /* ---------- legal dialogs ---------- */
  function renderDialogs() {
    $$("dialog.dlg").forEach(function (d) {
      var key = d.dataset.legal;
      $("h2", d).textContent = t("legal." + key + ".title");
      var body = $(".dlg-body", d);
      body.textContent = "";
      (t("legal." + key + ".body") || []).forEach(function (para) { body.appendChild(el("p", null, para)); });
    });
  }
  function initDialogs() {
    renderDialogs();
    $$("dialog.dlg").forEach(function (d) {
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

  /* ---------- images: degrade gracefully if a photo is missing ---------- */
  function initImages() {
    $$("img").forEach(function (img) {
      function bad() { if (img.parentNode) img.parentNode.classList.add("img-missing"); }
      if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) bad();
      else img.addEventListener("error", bad);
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
        META.updatedAt = json.updatedAt || null;
      })
      .catch(function () { /* keep inline fallback */ });
  }

  /* ---------- live language switcher ---------- */
  function markLangButtons() {
    $$("#lang-switch [data-lang]").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.dataset.lang === LANG));
    });
  }

  function relabelDynamic() {
    $$(".type-card").forEach(function (c) {
      var k = c.dataset.type;
      c.firstChild.textContent = t("builder.types." + k + ".name");
      c.lastChild.textContent = t("builder.types." + k + ".hint");
    });
    BUCKETS.forEach(function (k) { segs[k].label.textContent = t("builder.buckets." + k); });
    SCORE_KEYS.forEach(function (k) { capEls[k].label.textContent = t("builder.caps." + k); });
    fillTypeSelect();
    renderDialogs();
  }

  function setLang(next) {
    next = normLang(next);
    if (!next) return;
    var changed = next !== LANG;
    LANG = next;
    dict = I18N[LANG];
    try { localStorage.setItem(STORE_KEY, LANG); } catch (e) { /* storage blocked */ }
    // keep an explicit ?lang= in the address bar in sync so a reload does not undo the choice
    try {
      var u = new URL(location.href);
      if (u.searchParams.has("lang")) { u.searchParams.set("lang", LANG); history.replaceState(null, "", u.toString()); }
    } catch (e) { /* ignore */ }
    markLangButtons();
    if (!changed) return;
    applyI18n();
    relabelDynamic();
    setMode(mode);          // subject, message label, mailto
    setType(state.type);    // presets, range labels, tier text, table, diagrams, form sync
    updateHeaderCta();
  }

  /* ---------- init ---------- */
  function init() {
    applyI18n();
    buildTypeTabs();
    buildDiagrams();
    initDialogs();
    initForm();
    initImages();
    markLangButtons();
    $$("#lang-switch [data-lang]").forEach(function (b) {
      b.addEventListener("click", function () { setLang(b.dataset.lang); });
    });
    document.documentElement.classList.remove("i18n-pending");
    rangeEl.addEventListener("input", function () { state.budget = Number(rangeEl.value); update(); });
    state.budget = DB.gaming.def;
    setType("gaming");
    initRouter();
    loadData().then(function () {
      setType(state.type);   // re-render with live data, keeping the chosen budget
      if (current === "builder") renderBuilder(false);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
