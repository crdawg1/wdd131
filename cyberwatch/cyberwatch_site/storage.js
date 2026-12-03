// Shared helpers: saving/loading data and the default checklist.

const CHECKLIST_KEY = "cyberwatch-checklist";

export const defaultChecklist = [
  { id: 1, category: "Accounts", task: "Turn on multi-factor login", done: false },
  { id: 2, category: "Accounts", task: "Use a password manager", done: false },
  { id: 3, category: "Accounts", task: "Use a unique password for every account", done: false },
  { id: 4, category: "Accounts", task: "Check your passwords for breaches", done: false },
  { id: 5, category: "Accounts", task: "Review your account recovery info", done: false },
  { id: 6, category: "Devices", task: "Update your operating system", done: false },
  { id: 7, category: "Devices", task: "Turn on automatic updates", done: false },
  { id: 8, category: "Devices", task: "Turn on a firewall", done: false },
  { id: 9, category: "Devices", task: "Back up your files", done: false },
  { id: 10, category: "Devices", task: "Lock your screen automatically", done: false }
];

export function load(key, fallback) {
  try {
    const stored = JSON.parse(localStorage.getItem(key));
    return stored ?? fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked (private mode, full). The app still works without it.
  }
}

export function loadChecklist() {
  return load(CHECKLIST_KEY, structuredClone(defaultChecklist));
}

export function saveChecklist(items) {
  save(CHECKLIST_KEY, items);
}

export function getProgress(items) {
  const done = items.filter(item => item.done).length;
  const total = items.length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return { done, total, percent };
}
