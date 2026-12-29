import { APP_VERSION, RELEASE_NOTES } from "./config.js";
import {
  updateBanner,
  updateBannerBtn,
  updateBannerDismiss,
  whatsNewBtn,
  whatsNewCloseBtn,
  whatsNewDialog,
  whatsNewList,
  whatsNewTitle,
} from "./dom.js";

const VERSION_STORAGE_KEY = "tempo-version";

function markVersionSeen() {
  try {
    localStorage.setItem(VERSION_STORAGE_KEY, APP_VERSION);
  } catch {
    // Ignore storage errors
  }
  if (updateBanner) updateBanner.hidden = true;
}

function renderNotes() {
  const latest = RELEASE_NOTES[0];
  if (!latest || !whatsNewList) return;
  if (whatsNewTitle) whatsNewTitle.textContent = `What’s new in Tempo ${latest.version}`;
  whatsNewList.replaceChildren(
    ...latest.highlights.map((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      return li;
    }),
  );
}

function openWhatsNew() {
  renderNotes();
  markVersionSeen();
  if (!whatsNewDialog.open) {
    whatsNewDialog.removeAttribute("data-closing");
    whatsNewDialog.showModal();
    whatsNewDialog.focus();
  }
}

function closeWhatsNew() {
  if (!whatsNewDialog.open) return;
  whatsNewDialog.close();
}

// Show a non-blocking banner on the start screen only after an upgrade (not on first install)
try {
  const previousVersion = localStorage.getItem(VERSION_STORAGE_KEY);
  if (!previousVersion) {
    localStorage.setItem(VERSION_STORAGE_KEY, APP_VERSION);
  } else if (previousVersion !== APP_VERSION && updateBanner) {
    updateBanner.hidden = false;
  }
} catch {
  // Ignore storage errors
}

whatsNewBtn?.addEventListener("click", openWhatsNew);
updateBannerBtn?.addEventListener("click", openWhatsNew);
updateBannerDismiss?.addEventListener("click", markVersionSeen);
whatsNewCloseBtn?.addEventListener("click", closeWhatsNew);

// Fallback for Safari, which doesn't support closedby="any" yet
if (whatsNewDialog && !("closedBy" in HTMLDialogElement.prototype)) {
  whatsNewDialog.addEventListener("click", (e) => {
    if (e.target !== whatsNewDialog) return;
    const rect = whatsNewDialog.getBoundingClientRect();
    const inside =
      rect.top <= e.clientY &&
      e.clientY <= rect.bottom &&
      rect.left <= e.clientX &&
      e.clientX <= rect.right;
    if (!inside) closeWhatsNew();
  });
}
