// Checklist page: show tasks, toggle them, save progress.
import { loadChecklist, saveChecklist, getProgress } from "./storage.js";

const listArea = document.querySelector("#checklist");
const bar = document.querySelector("#progress-bar");
const summary = document.querySelector("#progress-text");
const resetButton = document.querySelector("#reset-button");

let items = loadChecklist();

function renderChecklist() {
  listArea.replaceChildren();

  // One card per category (Accounts, Devices, ...)
  const categories = [...new Set(items.map(item => item.category))];

  categories.forEach(category => {
    const card = document.createElement("section");
    card.className = "card";

    const heading = document.createElement("h2");
    heading.textContent = category;

    const list = document.createElement("ul");
    list.className = "task-list";

    items
      .filter(item => item.category === category)
      .forEach(item => {
        const li = document.createElement("li");
        const label = document.createElement("label");
        const box = document.createElement("input");
        box.type = "checkbox";
        box.checked = item.done;
        box.dataset.id = item.id;
        label.append(box, item.task);
        li.append(label);
        list.append(li);
      });

    card.append(heading, list);
    listArea.append(card);
  });
}

function updateProgress() {
  const { done, total, percent } = getProgress(items);
  bar.value = percent;
  summary.textContent = `${done} of ${total} tasks complete (${percent}%)`;
}

function toggleItem(id) {
  const item = items.find(task => task.id === id);
  if (item) {
    item.done = !item.done;
    saveChecklist(items);
    updateProgress();
  }
}

function resetChecklist() {
  items.forEach(item => {
    item.done = false;
  });
  saveChecklist(items);
  renderChecklist();
  updateProgress();
}

listArea.addEventListener("change", event => {
  if (event.target.matches("input[type='checkbox']")) {
    toggleItem(Number(event.target.dataset.id));
  }
});

resetButton.addEventListener("click", resetChecklist);

renderChecklist();
updateProgress();
