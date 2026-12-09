/* Shared NL / EN / UA language switcher for Universe PC static subpages. */
(function () {
  "use strict";

  const STORE_KEY = "universe_lang";
  const UI = {
    nl: {
      skip: "Ga naar de inhoud",
      homeLabel: "Universe PC, naar de homepage",
      navLabel: "Hoofdnavigatie",
      languageLabel: "Taal van de site",
      breadcrumbLabel: "Broodkruimelpad",
      footerLabel: "Voetnavigatie",
      home: "Home",
      examples: "Voorbeeldbuilds",
      guides: "Gidsen",
      process: "Zo bouw ik",
      builder: "Configurator",
      about: "Over & contact",
      quote: "Vraag een offerte aan",
      country: "Nederland",
      affiliate: "Affiliatebeleid",
      privacy: "Privacy",
    },
    en: {
      skip: "Skip to content",
      homeLabel: "Universe PC, home page",
      navLabel: "Main navigation",
      languageLabel: "Site language",
      breadcrumbLabel: "Breadcrumb",
      footerLabel: "Footer navigation",
      home: "Home",
      examples: "Example builds",
      guides: "Guides",
      process: "How I build",
      builder: "Configurator",
      about: "About & contact",
      quote: "Request a quote",
      country: "Netherlands",
      affiliate: "Affiliate policy",
      privacy: "Privacy",
    },
    uk: {
      skip: "Перейти до вмісту",
      homeLabel: "Universe PC, головна сторінка",
      navLabel: "Основна навігація",
      languageLabel: "Мова сайту",
      breadcrumbLabel: "Навігаційний шлях",
      footerLabel: "Навігація внизу сторінки",
      home: "Головна",
      examples: "Приклади збірок",
      guides: "Гайди",
      process: "Як я збираю ПК",
      builder: "Конфігуратор",
      about: "Про майстерню й контакти",
      quote: "Запросити кошторис",
      country: "Нідерланди",
      affiliate: "Партнерська політика",
      privacy: "Конфіденційність",
    },
  };

  function normLang(value) {
    const lang = String(value || "").toLowerCase().slice(0, 2);
    if (lang === "ua") return "uk";
    return Object.hasOwn(UI, lang) ? lang : null;
  }

  function pickLang() {
    const queryLang = normLang(new URLSearchParams(location.search).get("lang"));
    if (queryLang) return queryLang;
    try {
      return normLang(localStorage.getItem(STORE_KEY)) || "nl";
    } catch {
      return "nl";
    }
  }

  function translatePageChrome(d) {
    document.querySelector(".skip-link").textContent = d.skip;
    document.querySelector(".wordmark").setAttribute("aria-label", d.homeLabel);
    document.querySelector(".workshop-header .nav").setAttribute("aria-label", d.navLabel);
    document.getElementById("lang-switch").setAttribute("aria-label", d.languageLabel);
    document.querySelector(".breadcrumbs").setAttribute("aria-label", d.breadcrumbLabel);
    document.querySelector(".footer-links").setAttribute("aria-label", d.footerLabel);
    document.querySelector(".footer-id").firstChild.nodeValue = `Universe PC · ${d.country} · `;
    document.querySelector(".header-actions .workshop-cta").textContent = d.quote;

    const navLabels = {
      "#voorbeeldbuilds": d.examples,
      "gidsen/": d.guides,
      "proces/": d.process,
      "#builder": d.builder,
      "over/": d.about,
      "#affiliate": d.affiliate,
      "#privacy": d.privacy,
    };
    document.querySelectorAll(".workshop-header .nav a, .footer-links a").forEach((link) => {
      const match = Object.keys(navLabels).find((suffix) => link.getAttribute("href").endsWith(suffix));
      if (match) link.textContent = navLabels[match];
    });

    document.querySelectorAll(".breadcrumbs li a").forEach((link, index) => {
      if (index === 0) link.textContent = d.home;
      else link.textContent = link.hash === "#voorbeeldbuilds" ? d.examples : d.guides;
    });
  }

  function applyLang(lang) {
    document.documentElement.lang = lang;
    try { localStorage.setItem(STORE_KEY, lang); } catch { /* Storage is optional. */ }

    document.querySelectorAll("#lang-switch button[data-lang]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
    });

    const pageTitle = document.querySelector(".editorial[data-title-nl], body[data-title-nl]")
      .getAttribute(`data-title-${lang}`);
    document.title = `${pageTitle} | Universe PC`;
    document.querySelector('.breadcrumbs li[aria-current="page"]').textContent = pageTitle;
    translatePageChrome(UI[lang]);

    document.querySelectorAll("[data-lang-block]").forEach((block) => {
      block.hidden = block.getAttribute("data-lang-block") !== lang;
    });

    // Keep fragment URLs stable while giving only the visible heading its public ID.
    const anchors = document.querySelectorAll("[data-lang-anchor]");
    anchors.forEach((anchor) => anchor.removeAttribute("id"));
    anchors.forEach((anchor) => {
      if (!anchor.closest("[hidden]")) anchor.id = anchor.dataset.langAnchor;
    });
    if (location.hash) {
      const target = Array.from(anchors).find((anchor) => `#${anchor.id}` === location.hash);
      if (target) target.scrollIntoView();
    }

    document.querySelectorAll("[data-text-nl]").forEach((element) => {
      element.textContent = element.getAttribute(`data-text-${lang}`);
    });
    document.querySelectorAll("[data-placeholder-nl]").forEach((element) => {
      element.placeholder = element.getAttribute(`data-placeholder-${lang}`);
    });
    const activeIntro = document.querySelector(".editorial .article-intro:not([hidden] .article-intro)");
    document.querySelector('meta[name="description"]').content = activeIntro.textContent.trim();
    document.dispatchEvent(new Event("universe:languagechange"));
  }

  document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("#lang-switch button[data-lang]").forEach((button) => {
      button.addEventListener("click", () => {
        const lang = button.dataset.lang;
        const url = new URL(location.href);
        applyLang(lang);
        if (url.searchParams.has("lang")) {
          url.searchParams.set("lang", lang);
          try { history.replaceState(history.state, "", url); } catch { /* The URL may be read-only. */ }
        }
      });
    });
    applyLang(pickLang());
  });
})();
