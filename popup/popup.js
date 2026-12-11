const $ = (id) => document.getElementById(id);

let currentCard = null;
let flipped = false;
let sessionRetryIds = [];
let editingCardId = null;
let undoSnapshot = null;

function toast(m) {
  const t = $("toast");
  if (!t) return;
  t.textContent = m;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 1600);
}

function isSafeHttpUrl(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function sm2Update(card, quality) {
  let ease = card.ease || 2.5;
  let reps = card.reps || 0;
  let interval = card.interval || 0;

  if (quality < 3) {
    reps = 0;
    interval = 0;
    ease = Math.max(1.3, ease - 0.2);
    return {
      ...card,
      ease,
      reps,
      interval,
      dueAt: Date.now() + 60 * 1000 // 1-minute retry step
    };
  }

  reps += 1;
  if (reps === 1) interval = 1;
  else if (reps === 2) interval = 6;
  else interval = Math.round(interval * ease);
  ease = Math.max(1.3, ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02)));

  return {
    ...card,
    ease,
    reps,
    interval,
    dueAt: Date.now() + interval * 86400000
  };
}

function getSessionQueue(mcCards) {
  const now = Date.now();
  const dueNow = mcCards.filter((c) => (c.dueAt || 0) <= now && !sessionRetryIds.includes(c.id));
  const retries = sessionRetryIds
    .map((id) => mcCards.find((c) => c.id === id))
    .filter(Boolean);
  return [...dueNow, ...retries];
}

function renderCardFace() {
  if (!currentCard) {
    $("cardFace").textContent = "All caught up for today! Highlight text on any webpage -> Right-click -> Clip to MemoryClip.";
    $("rateRow").style.display = "none";
    $("srcWrap").hidden = true;
    return;
  }
  if (!flipped) {
    $("cardFace").textContent = currentCard.front + "\n\n(Click or press Space to reveal)";
    $("rateRow").style.display = "none";
    $("srcWrap").hidden = true;
  } else {
    $("cardFace").textContent = currentCard.back;
    $("rateRow").style.display = "flex";
    if (currentCard.srcUrl && isSafeHttpUrl(currentCard.srcUrl)) {
      $("cardSrcLink").href = currentCard.srcUrl;
      $("cardSrcLink").textContent = `Source: ${currentCard.srcUrl.slice(0, 48)}${currentCard.srcUrl.length > 48 ? "..." : ""} ↗`;
      $("srcWrap").hidden = false;
    } else {
      $("srcWrap").hidden = true;
    }
  }
}

async function render() {
  const { mcCards = [] } = await chrome.storage.local.get("mcCards");
  const queue = getSessionQueue(mcCards);
  $("duePill").textContent = `${queue.length} due / ${mcCards.length}`;
  $("undoRateBtn").hidden = !undoSnapshot;

  currentCard = queue[0] || null;
  flipped = false;
  renderCardFace();

  const panel = $("deckPanel");
  const dl = $("deckList");
  if (panel && panel.style.display !== "none" && dl) {
    const q = ($("deckSearch")?.value || "").trim().toLowerCase();
    const filtered = mcCards.filter((c) =>
      !q || `${c.front} ${c.back} ${c.srcUrl || ""}`.toLowerCase().includes(q)
    );
    $("clearDeckBtn").disabled = !mcCards.length;
    $("resetProgBtn").disabled = !mcCards.length;
    dl.textContent = "";

    if (!filtered.length) {
      const empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = mcCards.length ? "No cards match your search." : "No cards yet.";
      dl.appendChild(empty);
      return;
    }

    filtered.forEach((c) => {
      const itemWrap = document.createElement("div");
      itemWrap.className = "list-item";
      itemWrap.style.cssText = "flex-direction:column;align-items:stretch;gap:6px;";

      if (editingCardId === c.id) {
        const ef = document.createElement("input");
        ef.className = "input";
        ef.value = c.front;
        ef.placeholder = "Front";

        const eb = document.createElement("input");
        eb.className = "input";
        eb.value = c.back;
        eb.placeholder = "Back";

        const eu = document.createElement("input");
        eu.className = "input";
        eu.value = c.srcUrl || "";
        eu.placeholder = "Source URL (optional)";

        const btnRow = document.createElement("div");
        btnRow.className = "row";
        btnRow.style.justifyContent = "flex-end";

        const cancelBtn = document.createElement("button");
        cancelBtn.className = "btn";
        cancelBtn.style.cssText = "padding:4px 10px;font-size:11px;";
        cancelBtn.textContent = "Cancel";
        cancelBtn.addEventListener("click", () => {
          editingCardId = null;
          render();
        });

        const saveBtn = document.createElement("button");
        saveBtn.className = "btn btn-primary";
        saveBtn.style.cssText = "padding:4px 10px;font-size:11px;";
        saveBtn.textContent = "Save";
        saveBtn.addEventListener("click", async () => {
          const nf = ef.value.trim();
          const nb = eb.value.trim();
          if (!nf || !nb) { toast("Front & Back required"); return; }
          const fresh = await chrome.storage.local.get("mcCards");
          const next = (fresh.mcCards || []).map((x) =>
            x.id === c.id ? { ...x, front: nf, back: nb, srcUrl: eu.value.trim() } : x
          );
          editingCardId = null;
          await chrome.storage.local.set({ mcCards: next });
          toast("Card updated!");
          render();
        });

        btnRow.append(cancelBtn, saveBtn);
        itemWrap.append(ef, eb, eu, btnRow);
        dl.appendChild(itemWrap);
        return;
      }

      const topRow = document.createElement("div");
      topRow.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;";

      const sp = document.createElement("div");
      sp.className = "truncate";
      sp.style.cssText = "flex:1;min-width:0;";
      sp.textContent = c.front;
      sp.title = `${c.front}\n→ ${c.back}`;

      const btns = document.createElement("div");
      btns.style.cssText = "display:flex;align-items:center;gap:2px;flex-shrink:0;";

      if (c.srcUrl && isSafeHttpUrl(c.srcUrl)) {
        const lnk = document.createElement("a");
        lnk.href = c.srcUrl;
        lnk.target = "_blank";
        lnk.rel = "noopener noreferrer";
        lnk.className = "btn btn-ghost";
        lnk.textContent = "↗";
        lnk.title = c.srcUrl;
        lnk.style.cssText = "padding:2px 6px;text-decoration:none;";
        btns.appendChild(lnk);
      }

      const ed = document.createElement("button");
      ed.className = "btn btn-ghost";
      ed.textContent = "Edit";
      ed.style.cssText = "padding:2px 7px;font-size:11px;";
      ed.addEventListener("click", () => {
        editingCardId = c.id;
        render();
      });

      const rm = document.createElement("button");
      rm.className = "btn btn-ghost";
      rm.textContent = "×";
      rm.style.padding = "2px 6px";
      rm.addEventListener("click", async () => {
        sessionRetryIds = sessionRetryIds.filter((id) => id !== c.id);
        await chrome.storage.local.set({ mcCards: mcCards.filter((x) => x.id !== c.id) });
        toast("Card deleted");
        render();
      });

      btns.append(ed, rm);
      topRow.append(sp, btns);
      itemWrap.appendChild(topRow);
      dl.appendChild(itemWrap);
    });
  }
}

function flipCard() {
  if (!currentCard) return;
  flipped = !flipped;
  renderCardFace();
}

async function rateCard(q) {
  if (!currentCard) return;
  const { mcCards = [] } = await chrome.storage.local.get("mcCards");
  undoSnapshot = {
    cards: JSON.parse(JSON.stringify(mcCards)),
    retries: [...sessionRetryIds]
  };

  sessionRetryIds = sessionRetryIds.filter((id) => id !== currentCard.id);
  if (q < 3) {
    sessionRetryIds.push(currentCard.id);
  }

  const updated = mcCards.map((c) => (c.id === currentCard.id ? sm2Update(c, q) : c));
  await chrome.storage.local.set({ mcCards: updated });
  toast(q < 3 ? "Re-queued in session!" : "Scheduled!");
  render();
}

$("cardFace").addEventListener("click", flipCard);

document.querySelectorAll("#rateRow [data-q]").forEach((btn) => {
  btn.addEventListener("click", () => rateCard(Number(btn.dataset.q)));
});

document.addEventListener("keydown", (e) => {
  if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
  if (e.code === "Space") {
    e.preventDefault();
    flipCard();
  } else if (flipped && ["1", "2", "3", "4"].includes(e.key)) {
    const map = { "1": 1, "2": 3, "3": 4, "4": 5 };
    rateCard(map[e.key]);
  }
});

$("undoRateBtn").addEventListener("click", async () => {
  if (!undoSnapshot) return;
  const snap = undoSnapshot;
  undoSnapshot = null;
  sessionRetryIds = snap.retries;
  await chrome.storage.local.set({ mcCards: snap.cards });
  toast("Undid last rating");
  render();
});

$("manageBtn").addEventListener("click", () => {
  const panel = $("deckPanel");
  const open = panel.style.display === "none";
  panel.style.display = open ? "flex" : "none";
  $("manageBtn").textContent = open ? "Hide Deck" : "Show Deck";
  render();
});

$("deckSearch").addEventListener("input", render);

$("addBtn").addEventListener("click", async () => {
  const front = $("fInp").value.trim();
  const back = $("bInp").value.trim();
  if (!front || !back) return toast("Fill front & back");
  const { mcCards = [] } = await chrome.storage.local.get("mcCards");
  mcCards.unshift({
    id: "card_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
    front,
    back,
    srcUrl: "",
    ease: 2.5,
    interval: 0,
    reps: 0,
    dueAt: Date.now()
  });
  await chrome.storage.local.set({ mcCards });
  $("fInp").value = "";
  $("bInp").value = "";
  toast("Card added!");
  render();
});

$("expBtn").addEventListener("click", async () => {
  const { mcCards = [] } = await chrome.storage.local.get("mcCards");
  if (!mcCards.length) return toast("No cards to export");
  const clean = (s) => String(s || "").replace(/[\t\r\n]+/g, " ").trim();
  const tsv = mcCards.map((c) => `${clean(c.front)}\t${clean(c.back)}\t${clean(c.srcUrl)}`).join("\n");
  const blobUrl = URL.createObjectURL(new Blob([tsv], { type: "text/tab-separated-values" }));
  const a = document.createElement("a");
  a.href = blobUrl;
  a.download = "memoryclip-deck.tsv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
  toast("Exported TSV!");
});

$("impBtn").addEventListener("click", () => $("impFile").click());
$("impFile").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const raw = await file.text();
    let imported = [];
    if (file.name.toLowerCase().endsWith(".json") || raw.trim().startsWith("[")) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        imported = parsed
          .filter((x) => x && x.front && x.back)
          .map((x, idx) => ({
            id: "card_" + Date.now() + "_" + idx,
            front: String(x.front).trim(),
            back: String(x.back).trim(),
            srcUrl: String(x.srcUrl || "").trim(),
            ease: Number(x.ease) || 2.5,
            interval: Number(x.interval) || 0,
            reps: Number(x.reps) || 0,
            dueAt: Date.now()
          }));
      }
    } else {
      imported = raw
        .split(/\r?\n/)
        .map((line) => line.split("\t"))
        .filter((cols) => cols.length >= 2 && cols[0].trim() && cols[1].trim())
        .map((cols, idx) => ({
          id: "card_" + Date.now() + "_" + idx,
          front: cols[0].trim(),
          back: cols[1].trim(),
          srcUrl: (cols[2] || "").trim(),
          ease: 2.5,
          interval: 0,
          reps: 0,
          dueAt: Date.now()
        }));
    }
    if (!imported.length) { toast("No valid cards found"); return; }
    const { mcCards = [] } = await chrome.storage.local.get("mcCards");
    await chrome.storage.local.set({ mcCards: [...imported, ...mcCards] });
    toast(`Imported ${imported.length} cards!`);
    render();
  } catch {
    toast("Invalid import file");
  }
});

$("resetProgBtn").addEventListener("click", async () => {
  const { mcCards = [] } = await chrome.storage.local.get("mcCards");
  if (!mcCards.length) return;
  sessionRetryIds = [];
  undoSnapshot = null;
  const reset = mcCards.map((c) => ({ ...c, ease: 2.5, interval: 0, reps: 0, dueAt: Date.now() }));
  await chrome.storage.local.set({ mcCards: reset });
  toast("All cards marked due now");
  render();
});
$("resetFooterBtn").addEventListener("click", () => $("resetProgBtn").click());

$("clearDeckBtn").addEventListener("click", () => { $("deckConfirmBar").hidden = false; });
$("deckCancelBtn").addEventListener("click", () => { $("deckConfirmBar").hidden = true; });
$("deckOkBtn").addEventListener("click", async () => {
  $("deckConfirmBar").hidden = true;
  sessionRetryIds = [];
  undoSnapshot = null;
  editingCardId = null;
  await chrome.storage.local.set({ mcCards: [] });
  toast("Deck cleared");
  render();
});

render();
