/* Shared NL / EN / UA language switcher for Universe PC static subpages. */
(function () {
  "use strict";

  var STORE_KEY = "universe_lang";
  var LANGS = ["nl", "en", "uk"];

  var UI = {
    nl: {
      skip: "Ga naar de inhoud",
      nav: {
        examples: "Voorbeeldbuilds",
        guides: "Gidsen",
        process: "Zo bouw ik",
        builder: "Configurator",
        about: "Over & contact",
        quote: "Vraag een offerte aan"
      },
      footer: {
        id: "Universe PC · Nederland · ",
        about: "Over & contact",
        affiliate: "Affiliatebeleid",
        privacy: "Privacy"
      },
      ctaExamples: "Bekijk voorbeeldbuilds",
      ctaQuote: "Vraag een offerte aan",
      homeCrumb: "Home",
      guidesCrumb: "Koopgidsen & advies",
      langNote: "",
      offerte: {
        h1: "Vraag een offerte aan",
        intro: "Beschrijf je gebruik, budget en eventuele voorkeuren. Je ontvangt een voorstel met onderdelen, totaalprijs en verwachte levertijd.",
        budget: "Budget (EUR)",
        usage: "Waarvoor gebruik je de pc?",
        games: "Games of programma's",
        res: "Monitor of resolutie (optioneel)",
        notes: "Voorkeuren of opmerkingen (optioneel)",
        name: "Naam",
        email: "E-mailadres",
        submit: "Stel aanvraag op",
        copy: "Kopieer aanvraag"
      }
    },
    en: {
      skip: "Skip to content",
      nav: {
        examples: "Example builds",
        guides: "Guides",
        process: "How I build",
        builder: "Configurator",
        about: "About & contact",
        quote: "Request a quote"
      },
      footer: {
        id: "Universe PC · Netherlands · ",
        about: "About & contact",
        affiliate: "Affiliate policy",
        privacy: "Privacy"
      },
      ctaExamples: "View example builds",
      ctaQuote: "Request a quote",
      homeCrumb: "Home",
      guidesCrumb: "Buying guides & advice",
      langNote: "This guide is written in Dutch for our Netherlands workshop audience. Navigation, the PC Configurator and the quote form are available in English.",
      offerte: {
        h1: "Request a custom PC quote",
        intro: "Tell me your budget, games or workload, and any preferences. You will receive a clear proposal with parts, total price, and estimated lead time.",
        budget: "Budget (EUR)",
        usage: "What will you use the PC for?",
        games: "Games or applications",
        res: "Monitor or resolution (optional)",
        notes: "Preferences or notes (optional)",
        name: "Name",
        email: "Email address",
        submit: "Prepare quote request",
        copy: "Copy request"
      }
    },
    uk: {
      skip: "Перейти до вмісту",
      nav: {
        examples: "Приклади збірок",
        guides: "Гайди",
        process: "Як ми збираємо",
        builder: "Конфігуратор",
        about: "Про нас і контакти",
        quote: "Запросити кошторис"
      },
      footer: {
        id: "Universe PC · Нідерланди · ",
        about: "Про нас і контакти",
        affiliate: "Партнерські посилання",
        privacy: "Конфіденційність"
      },
      ctaExamples: "Дивитись приклади збірок",
      ctaQuote: "Запросити кошторис",
      homeCrumb: "Головна",
      guidesCrumb: "Гайди та поради",
      langNote: "Текст цієї статті написаний нідерландською для клієнтів у Нідерландах. Навігація, конфігуратор ПК і форма заявки повністю працюють українською.",
      offerte: {
        h1: "Запросити кошторис ПК",
        intro: "Опишіть задачі, бюджет і побажання. Ви отримаєте пропозицію зі складом комплектуючих, повною ціною та орієнтовним строком.",
        budget: "Бюджет (EUR)",
        usage: "Для чого потрібен ПК?",
        games: "Ігри або програми",
        res: "Монітор або роздільність (необов’язково)",
        notes: "Побажання чи коментарі (необов’язково)",
        name: "Ім’я",
        email: "E-mail",
        submit: "Сформувати заявку",
        copy: "Скопіювати заявку"
      }
    }
  };

  function normLang(v) {
    v = String(v || "").toLowerCase().slice(0, 2);
    if (v === "ua") v = "uk";
    return LANGS.indexOf(v) >= 0 ? v : null;
  }

  function pickLang() {
    try {
      var q = normLang(new URLSearchParams(location.search).get("lang"));
      if (q) return q;
    } catch (e) { /* ignore */ }
    try {
      var s = normLang(localStorage.getItem(STORE_KEY));
      if (s) return s;
    } catch (e) { /* ignore */ }
    return "nl";
  }

  function applyLang(lang) {
    var d = UI[lang] || UI.nl;
    document.documentElement.lang = lang;
    try { localStorage.setItem(STORE_KEY, lang); } catch (e) { /* ignore */ }

    var btns = document.querySelectorAll("#lang-switch button[data-lang]");
    btns.forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === lang));
    });

    var skip = document.querySelector(".skip-link");
    if (skip) skip.textContent = d.skip;

    var navLinks = document.querySelectorAll("header .nav a");
    navLinks.forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (href.indexOf("#voorbeeldbuilds") >= 0) a.textContent = d.nav.examples;
      else if (href.indexOf("gidsen") >= 0) a.textContent = d.nav.guides;
      else if (href.indexOf("proces") >= 0) a.textContent = d.nav.process;
      else if (href.indexOf("#builder") >= 0) a.textContent = d.nav.builder;
      else if (href.indexOf("over") >= 0) a.textContent = d.nav.about;
    });

    document.querySelectorAll("a.workshop-cta").forEach(function (a) {
      if ((a.getAttribute("href") || "").indexOf("offerte") >= 0) a.textContent = d.ctaQuote;
    });
    document.querySelectorAll(".btn-row a.btn").forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (href.indexOf("#voorbeeldbuilds") >= 0) a.textContent = d.ctaExamples;
    });

    var crumbs = document.querySelectorAll(".breadcrumbs li a");
    crumbs.forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (href === "../" || href === "../../") a.textContent = d.homeCrumb;
      else if (href.indexOf("gidsen") >= 0 || href === "../" && location.pathname.indexOf("/gidsen/") >= 0) a.textContent = d.guidesCrumb;
    });

    var fLinks = document.querySelectorAll("footer .footer-links a");
    fLinks.forEach(function (a) {
      var href = a.getAttribute("href") || "";
      if (href.indexOf("#affiliate") >= 0) a.textContent = d.footer.affiliate;
      else if (href.indexOf("#privacy") >= 0) a.textContent = d.footer.privacy;
      else if (href.indexOf("over") >= 0) a.textContent = d.footer.about;
    });

    // Offerte page form labels
    if (location.pathname.indexOf("/offerte") >= 0) {
      var h1 = document.querySelector(".editorial-head h1");
      var intro = document.querySelector(".editorial-head .article-intro");
      if (h1) h1.textContent = d.offerte.h1;
      if (intro) intro.textContent = d.offerte.intro;
      var map = {
        budget: d.offerte.budget,
        usage: d.offerte.usage,
        games: d.offerte.games,
        resolution: d.offerte.res,
        notes: d.offerte.notes,
        name: d.offerte.name,
        email: d.offerte.email
      };
      Object.keys(map).forEach(function (id) {
        var lbl = document.querySelector('label[for="' + id + '"]');
        if (lbl) lbl.textContent = map[id];
      });
      var subBtn = document.querySelector('#quote-form button[type="submit"]');
      if (subBtn) subBtn.textContent = d.offerte.submit;
      var copyBtn = document.getElementById("copy-quote");
      if (copyBtn) copyBtn.textContent = d.offerte.copy;
    }

    // Subtle language note on Dutch editorial pages when EN/UA is selected
    var existing = document.getElementById("subpage-lang-note");
    if (existing) existing.remove();
    if (d.langNote && location.pathname.indexOf("/offerte") < 0) {
      var head = document.querySelector(".editorial-head");
      if (head) {
        var note = document.createElement("p");
        note.id = "subpage-lang-note";
        note.className = "callout";
        note.style.marginTop = "12px";
        note.style.fontSize = "0.92rem";
        note.textContent = d.langNote;
        head.appendChild(note);
      }
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    var lang = pickLang();
    document.querySelectorAll("#lang-switch button[data-lang]").forEach(function (b) {
      b.addEventListener("click", function () {
        applyLang(b.getAttribute("data-lang"));
      });
    });
    applyLang(lang);
  });
})();
