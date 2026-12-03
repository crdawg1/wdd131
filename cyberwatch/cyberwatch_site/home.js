// Landing page: shows the checklist progress summary.
import { loadChecklist, getProgress } from "./storage.js";

const bar = document.querySelector("#home-progress");
const text = document.querySelector("#home-progress-text");

function showProgress() {
  const { done, total, percent } = getProgress(loadChecklist());
  bar.value = percent;
  text.textContent = `${done} of ${total} tasks complete (${percent}%)`;
}

showProgress();
