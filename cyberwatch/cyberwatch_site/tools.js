// Tools page: breach checker, CVE search, and watchlist.
import { load, save } from "./storage.js";

const WATCHLIST_KEY = "cyberwatch-watchlist";

// ---------- Page elements ----------
const breachForm = document.querySelector("#breach-form");
const passwordInput = document.querySelector("#password");
const breachStatus = document.querySelector("#breach-status");

const cveForm = document.querySelector("#cve-form");
const cveInput = document.querySelector("#cve-keyword");
const cveButton = document.querySelector("#cve-button");
const cveStatus = document.querySelector("#cve-status");
const cveResults = document.querySelector("#cve-results");
const severityFilter = document.querySelector("#severity-filter");
const sortSelect = document.querySelector("#sort-select");

const watchlistList = document.querySelector("#watchlist");
const watchlistEmpty = document.querySelector("#watchlist-empty");

// ---------- Data ----------
let currentResults = [];   // array of CVE objects from the last search
let currentKeyword = "";   // the software name that was searched
let watchlist = load(WATCHLIST_KEY, []); // array of { name, lastChecked }

// ---------- Small helpers ----------
function setStatus(element, message, type = "") {
  element.textContent = message;
  element.className = `status ${type}`.trim();
}

// ======================================================
// Breach checker
// ======================================================

// Turns text into a SHA-1 hash (uppercase hex) using the browser's built-in crypto.
async function sha1(text) {
  const bytes = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest("SHA-1", bytes);
  return [...new Uint8Array(hashBuffer)]
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

// Returns how many times the password appears in known breaches (0 = not found).
async function getBreachCount(password) {
  const hash = await sha1(password);
  const prefix = hash.slice(0, 5);   // only this part is sent
  const suffix = hash.slice(5);      // this part stays in your browser

  const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`);
  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  const text = await response.text();
  const match = text.split("\n").find(line => line.startsWith(suffix));
  return match ? Number(match.split(":")[1]) : 0;
}

async function handleBreachSubmit(event) {
  event.preventDefault();
  const password = passwordInput.value;

  if (password === "") {
    setStatus(breachStatus, "Please enter a password to check.", "warn");
    return;
  }

  setStatus(breachStatus, "Checking...");

  try {
    const count = await getBreachCount(password);
    if (count > 0) {
      setStatus(
        breachStatus,
        `Breached: this password appeared ${count.toLocaleString()} times in known breaches. Do not use it.`,
        "bad"
      );
    } else {
      setStatus(breachStatus, "Safe: this password was not found in known breaches.", "good");
    }
  } catch (error) {
    setStatus(breachStatus, "Could not check right now. Please try again later.", "warn");
  } finally {
    passwordInput.value = ""; // don't leave the password sitting in the page
  }
}

// ======================================================
// CVE search
// ======================================================

function getSeverity(score) {
  if (score === null) return "Unknown";
  if (score >= 9) return "Critical";
  if (score >= 7) return "High";
  if (score >= 4) return "Medium";
  return "Low";
}

// Asks the NVD for CVEs that match a keyword and returns a clean array of objects.
async function fetchCVEs(keyword) {
  const url =
    "https://services.nvd.nist.gov/rest/json/cves/2.0" +
    `?keywordSearch=${encodeURIComponent(keyword)}&resultsPerPage=20`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(String(response.status));
  }

  const data = await response.json();

  return data.vulnerabilities.map(({ cve }) => {
    const metrics = cve.metrics ?? {};
    const metric = (
      metrics.cvssMetricV31 ??
      metrics.cvssMetricV40 ??
      metrics.cvssMetricV30 ??
      metrics.cvssMetricV2 ??
      []
    )[0];
    const cvss = metric?.cvssData;
    const score = cvss?.baseScore ?? null;
    const fullDescription = cve.descriptions.find(d => d.lang === "en")?.value ?? "No description available.";

    // CWE ids describe the type of weakness (for example CWE-79 is cross-site scripting)
    const weaknesses = (cve.weaknesses ?? [])
      .flatMap(weakness => weakness.description.map(d => d.value))
      .filter(value => value.startsWith("CWE-"));

    return {
      id: cve.id,
      description: fullDescription.length > 200 ? `${fullDescription.slice(0, 200)}...` : fullDescription,
      fullDescription,
      score,
      severity: getSeverity(score),
      published: cve.published,
      modified: cve.lastModified,
      cvssVersion: cvss?.version ?? null,
      vector: cvss?.vectorString ?? null,
      weaknesses: [...new Set(weaknesses)],
      knownExploited: Boolean(cve.cisaExploitAdd)
    };
  });
}

// Applies the severity filter and sort choice to the current results.
function getVisibleResults() {
  const filtered = currentResults.filter(
    cve => severityFilter.value === "All" || cve.severity === severityFilter.value
  );

  return [...filtered].sort((a, b) => {
    if (sortSelect.value === "id") return a.id.localeCompare(b.id);
    const scoreA = a.score ?? -1;
    const scoreB = b.score ?? -1;
    return sortSelect.value === "score-asc" ? scoreA - scoreB : scoreB - scoreA;
  });
}

function formatDate(value) {
  return value ? new Date(value).toLocaleDateString() : "Unknown";
}

function addRow(list, label, value) {
  const term = document.createElement("dt");
  term.textContent = label;
  const definition = document.createElement("dd");
  definition.textContent = value;
  list.append(term, definition);
}

// The expandable "More details" section (uses the built-in <details> element).
function makeDetails(cve) {
  const details = document.createElement("details");

  const summary = document.createElement("summary");
  summary.textContent = "More details";

  const body = document.createElement("div");
  body.className = "details-body";

  const fullText = document.createElement("p");
  fullText.textContent = cve.fullDescription;

  const list = document.createElement("dl");
  addRow(list, "Published", formatDate(cve.published));
  addRow(list, "Last modified", formatDate(cve.modified));
  addRow(list, "CVSS", cve.vector ? `v${cve.cvssVersion}: ${cve.vector}` : "Not scored yet");
  addRow(list, "Weakness type", cve.weaknesses.length > 0 ? cve.weaknesses.join(", ") : "Not listed");
  if (cve.knownExploited) {
    addRow(list, "CISA", "Listed as a known exploited vulnerability");
  }

  body.append(fullText, list);

  details.append(summary, body);
  return details;
}

// Builds one result card. textContent is used (not innerHTML) so API text can't inject HTML.
function makeCard(cve) {
  const li = document.createElement("li");
  li.className = "card";

  const title = document.createElement("h3");
  const link = document.createElement("a");
  link.href = `https://nvd.nist.gov/vuln/detail/${encodeURIComponent(cve.id)}`;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.textContent = cve.id;
  link.setAttribute("aria-label", `${cve.id} on the NVD website (opens in a new tab)`);
  title.append(link);

  const badges = document.createElement("div");
  badges.className = "badges";

  const badge = document.createElement("span");
  badge.className = `badge ${cve.severity.toLowerCase()}`;
  badge.textContent = cve.score === null ? cve.severity : `${cve.severity} (${cve.score})`;
  badges.append(badge);

  if (cve.knownExploited) {
    const exploited = document.createElement("span");
    exploited.className = "badge exploited";
    exploited.textContent = "Known exploited";
    badges.append(exploited);
  }

  const description = document.createElement("p");
  description.textContent = cve.description;

  const addButton = document.createElement("button");
  addButton.type = "button";
  addButton.className = "button button-small";
  addButton.dataset.action = "add";
  addButton.textContent = "+ Watchlist";

  li.append(title, badges, description, makeDetails(cve), addButton);
  return li;
}

function renderResults() {
  const visible = getVisibleResults();
  cveResults.replaceChildren(...visible.map(makeCard));
}

// Runs a search and updates the page. Returns true if it worked.
async function runSearch(keyword) {
  cveButton.disabled = true; // helps avoid hitting the API rate limit
  setStatus(cveStatus, "Loading...");

  try {
    currentResults = await fetchCVEs(keyword);
    currentKeyword = keyword;
    renderResults();

    if (currentResults.length === 0) {
      setStatus(cveStatus, `No vulnerabilities found for "${keyword}".`);
    } else {
      setStatus(cveStatus, `Found ${currentResults.length} results for "${keyword}".`, "good");
    }
    return true;
  } catch (error) {
    currentResults = [];
    renderResults();

    if (error.message === "403" || error.message === "429") {
      setStatus(cveStatus, "The vulnerability database is limiting requests. Wait about 30 seconds and try again.", "warn");
    } else {
      setStatus(cveStatus, "Could not load results right now. Please try again later.", "warn");
    }
    return false;
  } finally {
    cveButton.disabled = false;
  }
}

async function handleCveSubmit(event) {
  event.preventDefault();
  const keyword = cveInput.value.trim();

  if (keyword === "") {
    setStatus(cveStatus, "Enter a software name to search.", "warn");
    return;
  }

  await runSearch(keyword);
}

// ======================================================
// Watchlist
// ======================================================

function addToWatchlist(name) {
  const exists = watchlist.some(item => item.name.toLowerCase() === name.toLowerCase());

  if (exists) {
    setStatus(cveStatus, `${name} is already on your watchlist.`, "warn");
    return;
  }

  watchlist.push({ name, lastChecked: new Date().toISOString() });
  save(WATCHLIST_KEY, watchlist);
  renderWatchlist();
  setStatus(cveStatus, `Added ${name} to your watchlist.`, "good");
}

function removeFromWatchlist(name) {
  watchlist = watchlist.filter(item => item.name !== name);
  save(WATCHLIST_KEY, watchlist);
  renderWatchlist();
}

async function checkAgain(name) {
  cveInput.value = name;
  const worked = await runSearch(name);

  if (worked) {
    const item = watchlist.find(entry => entry.name === name);
    if (item) {
      item.lastChecked = new Date().toISOString();
      save(WATCHLIST_KEY, watchlist);
      renderWatchlist();
    }
  }
}

function makeWatchlistItem(item) {
  const li = document.createElement("li");

  const info = document.createElement("div");
  const name = document.createElement("strong");
  name.textContent = item.name;
  const checked = document.createElement("div");
  checked.textContent = `Last checked: ${new Date(item.lastChecked).toLocaleDateString()}`;
  info.append(name, checked);

  const actions = document.createElement("div");
  actions.className = "actions";

  const againButton = document.createElement("button");
  againButton.type = "button";
  againButton.className = "button button-small";
  againButton.dataset.action = "check";
  againButton.dataset.name = item.name;
  againButton.textContent = "Check Again";
  againButton.setAttribute("aria-label", `Check ${item.name} again`);

  const removeButton = document.createElement("button");
  removeButton.type = "button";
  removeButton.className = "button button-small";
  removeButton.dataset.action = "remove";
  removeButton.dataset.name = item.name;
  removeButton.textContent = "Remove";
  removeButton.setAttribute("aria-label", `Remove ${item.name} from watchlist`);

  actions.append(againButton, removeButton);
  li.append(info, actions);
  return li;
}

function renderWatchlist() {
  watchlistEmpty.hidden = watchlist.length > 0;
  watchlistList.replaceChildren(...watchlist.map(makeWatchlistItem));
}

// ======================================================
// Events
// ======================================================

breachForm.addEventListener("submit", handleBreachSubmit);
cveForm.addEventListener("submit", handleCveSubmit);
severityFilter.addEventListener("change", renderResults);
sortSelect.addEventListener("change", renderResults);

// One listener handles every "+ Watchlist" button, even ones created later.
cveResults.addEventListener("click", event => {
  const button = event.target.closest("button[data-action='add']");
  if (button) addToWatchlist(currentKeyword);
});

watchlistList.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  if (button.dataset.action === "remove") {
    removeFromWatchlist(button.dataset.name);
  } else if (button.dataset.action === "check") {
    checkAgain(button.dataset.name);
  }
});

renderWatchlist();
