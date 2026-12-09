"use strict";

const form = document.getElementById("quote-form");
const fields = form.elements;
const usage = fields.namedItem("usage");
const summary = document.getElementById("quote-summary");
const summaryText = document.getElementById("summary-text");
const statusMessage = document.getElementById("quote-status");
const emailLink = document.getElementById("open-email");

const copy = {
  nl: {
    locale: "nl-NL",
    builds: {
      "gaming-1080p": "Game-pc voor 1080p",
      "gaming-1440p": "Game-pc voor 1440p",
      "werk-studie": "Stille pc voor werk en studie",
    },
    greeting: "Hallo Universe PC,",
    intro: "Ik ontvang graag een offerte.",
    subject: "Offerteaanvraag Universe PC",
    usage: "Gebruik",
    budget: "Budget",
    build: "Voorbeeldbuild",
    software: "Games of programma’s",
    monitor: "Monitor of resolutie",
    preferences: "Voorkeuren of opmerkingen",
    name: "Naam",
    email: "E-mailadres",
    copied: "Aanvraag gekopieerd.",
    copyFallback: "De tekst is geselecteerd. Kopieer met Ctrl+C of via het menu van je apparaat.",
    required: "Vul dit veld in.",
    chooseUsage: "Kies het voornaamste gebruik.",
    invalidEmail: "Vul een geldig e-mailadres in.",
    invalidBudget: "Vul een budget van minstens € 1 in, in hele euro’s.",
  },
  en: {
    locale: "en-GB",
    builds: {
      "gaming-1080p": "Gaming PC for 1080p",
      "gaming-1440p": "Gaming PC for 1440p",
      "werk-studie": "Quiet PC for work and study",
    },
    greeting: "Hello Universe PC,",
    intro: "I’d like to request a quote.",
    subject: "Universe PC quote request",
    usage: "Intended use",
    budget: "Budget",
    build: "Example build",
    software: "Games or applications",
    monitor: "Monitor or resolution",
    preferences: "Preferences or notes",
    name: "Name",
    email: "Email address",
    copied: "Request copied.",
    copyFallback: "The text is selected. Copy it with Ctrl+C or using your device’s menu.",
    required: "Fill in this field.",
    chooseUsage: "Choose the main use.",
    invalidEmail: "Enter a valid email address.",
    invalidBudget: "Enter a budget of at least €1, in whole euros.",
  },
  uk: {
    locale: "uk-UA",
    builds: {
      "gaming-1080p": "Ігровий ПК для 1080p",
      "gaming-1440p": "Ігровий ПК для 1440p",
      "werk-studie": "Тихий ПК для роботи й навчання",
    },
    greeting: "Вітаю, Universe PC!",
    intro: "Прошу підготувати кошторис.",
    subject: "Запит кошторису Universe PC",
    usage: "Призначення",
    budget: "Бюджет",
    build: "Приклад збірки",
    software: "Ігри або програми",
    monitor: "Монітор або роздільність",
    preferences: "Побажання чи коментарі",
    name: "Ім’я",
    email: "Електронна адреса",
    copied: "Заявку скопійовано.",
    copyFallback: "Текст виділено. Скопіюйте його за допомогою Ctrl+C або меню вашого пристрою.",
    required: "Заповніть це поле.",
    chooseUsage: "Виберіть основне призначення.",
    invalidEmail: "Введіть дійсну електронну адресу.",
    invalidBudget: "Введіть бюджет у цілих євро, щонайменше 1 €.",
  },
};

function currentCopy() {
  return copy[document.documentElement.lang] || copy.nl;
}

const params = new URLSearchParams(location.search);
const buildParam = params.get("build");
const build = Object.hasOwn(copy.nl.builds, buildParam) ? buildParam : null;
const budget = params.get("budget");
let request;

if (build) {
  usage.value = build;
  document.getElementById("build-field").hidden = false;
}
if (/^[1-9]\d{0,6}$/.test(budget ?? "")) {
  fields.namedItem("budget").value = budget;
}

function renderDraft() {
  const d = currentCopy();
  const value = (name) => request.get(name).trim();
  const usageLabel = Array.from(usage.options).find((option) => option.value === value("usage")).textContent;
  const euros = new Intl.NumberFormat(d.locale, {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0,
  });
  const lines = [
    d.greeting,
    "",
    d.intro,
    "",
    `${d.usage}: ${usageLabel}`,
    `${d.budget}: ${euros.format(Number(value("budget")))}`,
  ];
  if (build) lines.push(`${d.build}: ${d.builds[build]}`);
  lines.push(`${d.software}: ${value("software")}`);
  if (value("monitor")) lines.push(`${d.monitor}: ${value("monitor")}`);
  if (value("preferences")) lines.push("", `${d.preferences}:`, value("preferences"));
  lines.push("", `${d.name}: ${value("name")}`, `${d.email}: ${value("email")}`);

  const subject = encodeURIComponent(`${d.subject} – ${usageLabel}`);
  const body = encodeURIComponent(lines.join("\r\n"));
  emailLink.href = `mailto:lebkoding2@gmail.com?subject=${subject}&body=${body}`;
  summaryText.value = lines.join("\n");
  statusMessage.textContent = "";
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  request = new FormData(form);
  renderDraft();
  summary.hidden = false;
  document.getElementById("summary-title").focus();
  emailLink.click();
});

form.addEventListener("invalid", (event) => {
  const field = event.target;
  const d = currentCopy();
  if (field === usage) field.setCustomValidity(d.chooseUsage);
  else if (field.validity.badInput || field.validity.rangeUnderflow || field.validity.stepMismatch) {
    field.setCustomValidity(d.invalidBudget);
  } else if (field.validity.typeMismatch) field.setCustomValidity(d.invalidEmail);
  else if (field.validity.valueMissing) field.setCustomValidity(d.required);
}, true);

form.addEventListener("input", (event) => event.target.setCustomValidity(""));

document.addEventListener("universe:languagechange", () => {
  if (build) fields.namedItem("build").value = currentCopy().builds[build];
  Array.from(fields).forEach((field) => field.setCustomValidity(""));
  if (request) renderDraft();
});

document.getElementById("copy-quote").addEventListener("click", async () => {
  const text = summaryText.value;
  try {
    await navigator.clipboard.writeText(text);
    if (text === summaryText.value) statusMessage.textContent = currentCopy().copied;
  } catch {
    if (text !== summaryText.value) return;
    summaryText.focus();
    summaryText.select();
    statusMessage.textContent = currentCopy().copyFallback;
  }
});

if (build) fields.namedItem("build").value = currentCopy().builds[build];
form.hidden = false;