// MemoryClip — Context Menu Clipper & Due Badge
async function updateBadge() {
  try {
    const { mcCards = [] } = await chrome.storage.local.get("mcCards");
    const due = mcCards.filter((c) => (c.dueAt || 0) <= Date.now()).length;
    await chrome.action.setBadgeText({ text: due ? String(due) : "" });
    await chrome.action.setBadgeBackgroundColor({ color: "#4F46E5" });
  } catch {
    // Ignore badge errors
  }
}

function buildSmartFront(selectionText, pageTitle) {
  const clean = selectionText.replace(/\s+/g, " ").trim();
  const titleHint = (pageTitle || "Web").replace(/\s+[-|—].*$/, "").trim().slice(0, 28) || "Web";
  const words = clean.split(" ").filter(Boolean);

  // If sentence has a clear definition separator, prompt with the subject side
  const sepMatch = clean.match(/^(.{6,60}?)\s+(?:is defined as|refers to|means|:|—)\s+(.{8,})$/i);
  if (sepMatch) {
    return `${sepMatch[1].trim()} — define / explain? (${titleHint})`;
  }

  // Otherwise build a smart cloze when >= 7 words, or distinct excerpt preview
  if (words.length >= 7) {
    const midStart = Math.floor(words.length * 0.25);
    const midEnd = Math.ceil(words.length * 0.8);
    let targetIdx = -1;
    let bestLen = 0;
    for (let i = midStart; i < midEnd; i++) {
      const bare = words[i].replace(/[^\p{L}\p{N}]/gu, "");
      if (bare.length > bestLen && bare.length >= 5) {
        bestLen = bare.length;
        targetIdx = i;
      }
    }
    if (targetIdx !== -1) {
      const clozeWords = words.slice(0, 22).map((w, idx) => (idx === targetIdx ? "____" : w));
      const suffix = words.length > 22 ? "..." : "";
      return `Fill in (${titleHint}): "${clozeWords.join(" ")}${suffix}"`;
    }
  }

  const preview = words.slice(0, 6).join(" ");
  return `Recall (${titleHint}): "${preview}${words.length > 6 ? "..." : ""}" — key takeaway?`;
}

function ensureMenu() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "mc_clip",
      title: "Clip to MemoryClip Flashcard",
      contexts: ["selection"]
    });
  });
}

chrome.runtime.onInstalled.addListener(() => {
  ensureMenu();
  chrome.alarms.create("mc_due", { periodInMinutes: 30 });
  updateBadge();
});

chrome.runtime.onStartup.addListener(() => {
  ensureMenu();
  updateBadge();
});

chrome.alarms.onAlarm.addListener(updateBadge);
chrome.storage.onChanged.addListener((c) => {
  if (c.mcCards) updateBadge();
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "mc_clip" || !info.selectionText) return;
  const cleanBack = info.selectionText.trim();
  if (!cleanBack) return;

  const { mcCards = [] } = await chrome.storage.local.get("mcCards");
  mcCards.unshift({
    id: "card_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    front: buildSmartFront(cleanBack, tab?.title),
    back: cleanBack,
    srcUrl: tab?.url || "",
    ease: 2.5,
    interval: 0,
    reps: 0,
    dueAt: Date.now()
  });
  await chrome.storage.local.set({ mcCards });
  await updateBadge();
});
