"use strict";

const form = document.getElementById("quote-form");
const fields = form.elements;
const summary = document.getElementById("quote-summary");
const summaryText = document.getElementById("summary-text");
const statusMessage = document.getElementById("quote-status");
const emailLink = document.getElementById("open-email");
const buildNames = new Map([
  ["gaming-1080p", "Game-pc voor 1080p"],
  ["gaming-1440p", "Game-pc voor 1440p"],
  ["werk-studie", "Stille pc voor werk en studie"],
]);
const params = new URLSearchParams(window.location.search);
const build = params.get("build");
const budget = params.get("budget");
const euros = new Intl.NumberFormat("nl-NL", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
});

if (buildNames.has(build)) {
  fields.namedItem("build").value = buildNames.get(build);
  fields.namedItem("usage").value = build;
  document.getElementById("build-field").hidden = false;
}
if (/^[1-9]\d{0,6}$/.test(budget ?? "")) {
  fields.namedItem("budget").value = budget;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const value = (name) => data.get(name).trim();
  const usageLabel = fields.namedItem("usage").selectedOptions[0].textContent;
  const lines = [
    "Hallo Universe PC,",
    "",
    "Ik ontvang graag een offerte.",
    "",
    `Gebruik: ${usageLabel}`,
    `Budget: ${euros.format(Number(value("budget")))}`,
  ];
  if (value("build")) lines.push(`Voorbeeldbuild: ${value("build")}`);
  lines.push(`Games of programma's: ${value("software")}`);
  if (value("monitor")) lines.push(`Monitor of resolutie: ${value("monitor")}`);
  if (value("preferences")) lines.push("", "Voorkeuren of opmerkingen:", value("preferences"));
  lines.push("", `Naam: ${value("name")}`, `E-mailadres: ${value("email")}`);

  const subject = encodeURIComponent(`Offerteaanvraag Universe PC – ${usageLabel}`);
  const body = encodeURIComponent(lines.join("\r\n"));
  emailLink.href = `mailto:lebkoding2@gmail.com?subject=${subject}&body=${body}`;
  summaryText.value = lines.join("\n");
  statusMessage.textContent = "";
  summary.hidden = false;
  document.getElementById("summary-title").focus();
  emailLink.click();
});

document.getElementById("copy-quote").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(summaryText.value);
    statusMessage.textContent = "Aanvraag gekopieerd.";
  } catch {
    summaryText.focus();
    summaryText.select();
    statusMessage.textContent = "De tekst is geselecteerd. Kopieer met Ctrl+C of via het menu van je apparaat.";
  }
});

form.hidden = false;
