"use strict";

const GRID_SIZE = 9;
const CELL_COUNT = GRID_SIZE * GRID_SIZE;
const MAPS_DIR = "maps";
const SAVE_ENDPOINT = "api/maps";
const VERSION_ID = /^\d+(\.\d+)*$/;

// where you land rather than walk: the arrow up from the depth above, and the start of the run
const ENTRY_TILES = ["↑", "⇧", "🚩\nStart"];

// the ❓ tile is drawn as a carved stone block, the way the game shows it
const UNKNOWN_TILE = "❓\nUnknown";
// Lock-free and Takes time are one gate in two states, shut and shut behind bars
const LOCK_FREE_TILE = "🔓\nLock-free";
const TAKES_TIME_TILE = "⏳\nTakes time";
// "9 🔥" and "5 💎" are drawn: the icon fills the tile, the count sits across its foot
const ICON_TILE = /^(\d+) (🔥|💎)$/u;

// the stylesheet draws tiles painted with these two; only a hand-set colour still wins
const DEFAULT_BGS = ["#34363c", "#59627f"];

const EMPTY_CELL = {
  text: "",
  textColor: "#ffffff",
  bgColor: "#34363c"
};

const ITEMS = [
  { id: "erase", name: "Erase", symbol: "×", short: "", color: "#b8b8b8", bg: "#34363c", quantity: false, erase: true },
  { id: "up", name: "↑UP↑", symbol: "↑", short: "↑", color: "#ffffff", bg: "#59627f", quantity: false },
  { id: "down", name: "↓DOWN↓", symbol: "↓", short: "↓", color: "#ffffff", bg: "#59627f", quantity: false },
  { id: "lock_free_tiles", name: "Lock-free Tiles", symbol: "LF", short: "🔓\nLock-free", color: "#a3d2af", bg: "#59627f", quantity: false },
  { id: "unknown", name: "Unknown", symbol: "?", short: "❓\nUnknown", color: "#c9ccd6", bg: "#59627f", quantity: false },
  { id: "start", name: "Start", symbol: "St", short: "🚩\nStart", color: "#ffffff", bg: "#59627f", quantity: false },
  { id: "takes_time", name: "Takes time", symbol: "T", short: "⏳\nTakes time", color: "#c9ccd6", bg: "#59627f", quantity: false },
  { id: "other", name: "Other", symbol: "Aa", short: "", color: "#ffffff", bg: "#59627f", other: true },

  { id: "fire_stones", name: "Fire Stones", symbol: "FS", short: "", icon: "🔥", color: "#f0a22e", bg: "#59627f" },
  { id: "diamonds", name: "Diamonds", symbol: "Dia", short: "", icon: "💎", color: "#54d7ef", bg: "#59627f" },
  { id: "crafting_shards", name: "Crafting Shards", symbol: "CS", short: "Crafting Shards", color: "#dca84b", bg: "#59627f" },
  { id: "pet_eggs", name: "Pet Eggs", symbol: "Egg", short: "Pet Eggs", color: "#9dd49d", bg: "#59627f" },
  { id: "skill_points", name: "Skill Points", symbol: "SP", short: "Skill Points", color: "#e5c95b", bg: "#59627f" },
  { id: "perk_tickets", name: "Perk Tickets", symbol: "PT", short: "Perk Tickets", color: "#e996a9", bg: "#59627f" },
  { id: "fortune_hero_weapon", name: "Fortune Hero Weapon", symbol: "FHW", short: "Fortune Hero Weapon", color: "#92bfe5", bg: "#59627f", quantity: false },
  { id: "fortune_hero_scroll", name: "Fortune Hero Scroll", symbol: "FHS", short: "Fortune Hero Scroll", color: "#b9a0dc", bg: "#59627f", quantity: false },

  { id: "normal_equipment", name: "Normal Equipment drops", symbol: "Eq", short: "Normal Equipment", color: "#ffffff", bg: "#59627f", quantity: false },
  { id: "event_equipment", name: "Event Equipment drops", symbol: "Eq", short: "Event Equipment", color: "#e3949f", bg: "#59627f", quantity: false },
  { id: "rare_equipment", name: "Rare Equipment drops", symbol: "Eq", short: "Rare Equipment", color: "#80aee0", bg: "#59627f", quantity: false },
  { id: "legendary_equipment", name: "Legendary Equipment drops", symbol: "Eq", short: "Legendary Equipment", color: "#dba34b", bg: "#59627f", quantity: false },
  { id: "mythic_equipment", name: "Mythic Equipment Drop", symbol: "Eq", short: "Mythic Equipment", color: "#b891d4", bg: "#59627f", quantity: false },
  { id: "unique_equipment", name: "Unique Equipment Drop", symbol: "Eq", short: "Unique Equipment", color: "#76cbc2", bg: "#59627f", quantity: false },

  { id: "event_bundle", name: "Event Bundle", symbol: "EB", short: "Event Bundle", color: "#f0c987", bg: "#59627f", quantity: false },

  { id: "event_cosmetics", name: "Event Cosmetics", symbol: "EC", short: "Event Cosmetics", color: "#df96c1", bg: "#59627f" },
  { id: "raid_card_fragments", name: "Raid Card Fragments", symbol: "RCF", short: "Card Fragments", color: "#d0b6ea", bg: "#59627f" },
  { id: "raid_wild_cards", name: "Raid Wild Cards", symbol: "RWC", short: "Raid Wild Cards", color: "#ca91da", bg: "#59627f" },

  { id: "silver_keys", name: "Silver Keys", symbol: "SK", short: "🔑\nSilver Key", color: "#d6d6d7", bg: "#59627f", quantity: false },
  { id: "silver_locks", name: "Silver Locks", symbol: "SL", short: "🔒\nSilver Lock", color: "#d6d6d7", bg: "#59627f", quantity: false },
  { id: "gold_keys", name: "Gold Keys", symbol: "GK", short: "🔑\nGold Key", color: "#dfb654", bg: "#59627f", quantity: false },
  { id: "gold_locks", name: "Gold Locks", symbol: "GL", short: "🔒\nGold Lock", color: "#dfb654", bg: "#59627f", quantity: false },
  { id: "special_keys", name: "Special Keys", symbol: "SpK", short: "🔑\n{name}", suffix: "Key", color: "#b69bd5", bg: "#59627f", quantity: false, special: true },
  { id: "special_locks", name: "Special Locks", symbol: "SpL", short: "🔒\n{name}", suffix: "Lock", color: "#b69bd5", bg: "#59627f", quantity: false, special: true }

];

const ERASE_ITEM = ITEMS.find((item) => item.erase);

const state = {
  // every version of the dungeon, newest first, and the one being painted
  versions: [],
  version: null,
  depths: [],
  activeDepthId: null,
  selectedItemId: "fire_stones",
  quantities: Object.fromEntries(
    ITEMS
      .filter((item) => item.quantity !== false && !item.other && !item.erase)
      .map((item) => [item.id, 1])
  ),
  otherText: "Other",
  otherColor: "#ffffff",
  specialText: Object.fromEntries(
    ITEMS.filter((item) => item.special).map((item) => [item.id, ""])
  ),
  pointerDown: false,
  pointerErase: false,
  dragTouched: new Set()
};

const els = {};

function uid() {
  return `depth-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function makeEmptyCells() {
  return Array.from({ length: CELL_COUNT }, () => ({ ...EMPTY_CELL }));
}

function normalizeCell(cell) {
  return {
    text: String(cell?.text || "").slice(0, 32),
    textColor: cell?.textColor || "#ffffff",
    bgColor: cell?.bgColor || EMPTY_CELL.bgColor
  };
}

function normalizeDepth(depth, index) {
  return {
    id: depth?.id || uid(),
    name: String(depth?.name || `Depth ${index + 1}`),
    cells:
      Array.isArray(depth?.cells) && depth.cells.length === CELL_COUNT
        ? depth.cells.map(normalizeCell)
        : makeEmptyCells()
  };
}

async function fetchJson(path) {
  const response = await fetch(path, { cache: "no-store" });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.json();
}

async function fetchDepths(version) {
  const data = await fetchJson(`${MAPS_DIR}/${version}.json`);

  if (
    !data ||
    Number(data.gridSize) !== GRID_SIZE ||
    !Array.isArray(data.depths) ||
    data.depths.length === 0
  ) {
    throw new Error(`${MAPS_DIR}/${version}.json is not a valid depths file`);
  }

  return data.depths.map(normalizeDepth);
}

function setVersionInUrl(version) {
  const url = new URL(window.location.href);
  url.searchParams.set("v", version);
  window.history.replaceState(null, "", url);
}

async function loadInitialData() {
  try {
    const list = await fetchJson(`${MAPS_DIR}/versions.json`);

    if (!Array.isArray(list?.versions) || list.versions.length === 0) {
      throw new Error(`${MAPS_DIR}/versions.json lists no version`);
    }

    state.versions = list.versions;

    const requested = new URLSearchParams(window.location.search).get("v");
    state.version = state.versions.includes(requested) ? requested : state.versions[0];
    state.depths = await fetchDepths(state.version);
    state.activeDepthId = state.depths[0].id;
    setSaveState("Loaded");
  } catch (error) {
    console.error(error);
    // no version: nothing can be saved, the server refuses a save without one
    state.version = null;
    state.depths = [
      {
        id: uid(),
        name: "Depth 1",
        cells: makeEmptyCells()
      }
    ];
    state.activeDepthId = state.depths[0].id;
    setSaveState("Load failed", true);
    toast("Can't read the maps. Is server.js running?");
  }
}

let saveTimer = null;
let saveChain = Promise.resolve();
// the version and the depths a scheduled save will write, taken when the change was made:
// switching version before the timer fires must not send one version's depths to another
let pendingSave = null;

function setSaveState(text, failed) {
  els.saveState.textContent = text;
  els.saveState.classList.toggle("is-error", Boolean(failed));
}

function scheduleSave() {
  setSaveState("Saving");
  clearTimeout(saveTimer);
  pendingSave = { version: state.version, depths: state.depths };
  saveTimer = setTimeout(flushSave, 350);
}

// sends the save that is waiting, if any, and resolves once every save so far has landed
function flushSave() {
  clearTimeout(saveTimer);

  if (pendingSave) {
    const { version, depths } = pendingSave;
    pendingSave = null;
    // chained so two writes can never land out of order
    saveChain = saveChain.then(() => sendDepths(version, depths));
  }

  return saveChain;
}

async function sendDepths(version, depths) {
  try {
    if (!version) throw new Error("no version loaded");

    const response = await fetch(`${SAVE_ENDPOINT}/${version}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        version: 1,
        gridSize: GRID_SIZE,
        depths
      })
    });

    const payload = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(payload.error || `HTTP ${response.status}`);
    }

    if (Array.isArray(payload.versions)) {
      state.versions = payload.versions;
      renderVersionSelect();
    }

    setSaveState("Saved");
    return true;
  } catch (error) {
    console.error(error);
    setSaveState("Not saved", true);
    toast(`Save failed: ${error.message}. Is server.js running?`);
    return false;
  }
}

function activeDepth() {
  return state.depths.find((depth) => depth.id === state.activeDepthId) || null;
}

function buildGrid() {
  els.grid.innerHTML = "";

  for (let i = 0; i < CELL_COUNT; i += 1) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "depth-cell";
    cell.dataset.index = i;

    cell.addEventListener("pointerdown", (event) => {
      if (event.button !== 0 && event.button !== 2) return;
      event.preventDefault();

      state.pointerDown = true;
      state.pointerErase = event.button === 2;
      state.dragTouched.clear();
      applySelectedItem(i);

      window.addEventListener(
        "pointerup",
        () => {
          state.pointerDown = false;
          state.pointerErase = false;
          state.dragTouched.clear();
        },
        { once: true }
      );
    });

    cell.addEventListener("pointerenter", (event) => {
      // 1 is the left button, 2 the right one, and a drag has to stay on the one it started with
      if (state.pointerDown && (event.buttons & (state.pointerErase ? 2 : 1))) {
        applySelectedItem(i);
      }
    });

    // the right button paints, it does not open the browser menu
    cell.addEventListener("contextmenu", (event) => event.preventDefault());

    els.grid.appendChild(cell);
  }
}

function countTiles(cells) {
  return cells.filter((cell) => {
    const text = cell.text.trim();
    return text && !ENTRY_TILES.includes(text);
  }).length;
}

function renderTileCount() {
  const depth = activeDepth();
  const total = depth ? countTiles(depth.cells) : 0;

  els.tileCount.hidden = !depth;
  els.tileCount.textContent = `${total} ${total === 1 ? "tile" : "tiles"}`;
}

function renderGrid() {
  const depth = activeDepth();
  renderTileCount();
  if (!depth) return;

  const cells = [...els.grid.querySelectorAll(".depth-cell")];

  depth.cells.forEach((cell, index) => {
    const el = cells[index];
    if (!el) return;

    el.textContent = cell.text || "";
    el.style.backgroundColor = DEFAULT_BGS.includes(cell.bgColor) ? "" : cell.bgColor;
    el.style.color = cell.textColor || EMPTY_CELL.textColor;
    el.classList.toggle("active-cell", Boolean(cell.text));
    el.classList.toggle("unknown-cell", cell.text === UNKNOWN_TILE);

    const row = Math.floor(index / GRID_SIZE) + 1;
    const column = String.fromCharCode(65 + (index % GRID_SIZE));
    el.title = cell.text ? `${column}${row}: ${cell.text}` : `${column}${row}`;

    if (["↑", "↓", "⇩", "⇧"].includes(cell.text)) {
      const arrow = document.createElement("span");
      arrow.className = "arrow";
      arrow.textContent = cell.text;
      el.replaceChildren(arrow);
    }

    if (cell.text === UNKNOWN_TILE) {
      const mark = document.createElement("span");
      mark.className = "unknown";
      mark.textContent = "?";
      el.replaceChildren(mark);
      // the stone comes from the stylesheet, the painted colours would cover it
      el.style.backgroundColor = "";
      el.style.color = "";
    }

    if (cell.text === LOCK_FREE_TILE || cell.text === TAKES_TIME_TILE) {
      const gate = document.createElement("span");
      gate.className = cell.text === TAKES_TIME_TILE ? "gate barred" : "gate";
      el.replaceChildren(gate);
      el.style.color = "";
    }

    const loot = cell.text.match(ICON_TILE);
    if (loot) {
      const icon = document.createElement("span");
      icon.className = "icon";
      icon.textContent = loot[2];

      const qty = document.createElement("span");
      qty.className = "qty";
      qty.textContent = loot[1];

      el.replaceChildren(icon, qty);
      el.style.color = "";
    }
  });
}

function renderDepthList() {
  els.depthList.innerHTML = "";

  state.depths.forEach((depth) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "depth-item";
    button.textContent = depth.name;
    button.classList.toggle("active", depth.id === state.activeDepthId);

    button.addEventListener("click", () => {
      state.activeDepthId = depth.id;
      renderAll();
    });

    els.depthList.appendChild(button);
  });
}

function renderDepthTitle() {
  els.depthTitle.textContent = activeDepth()?.name || "Depth";
}

function renderItemTable() {
  els.itemTable.innerHTML = "";

  ITEMS.forEach((item) => {
    const row = document.createElement("div");
    row.className = "item-row";
    row.classList.toggle("active", state.selectedItemId === item.id);

    const select = document.createElement("button");
    select.type = "button";
    select.className = "item-select";
    select.style.setProperty("--item-color", item.color);
    select.title = item.name;

    const symbol = document.createElement("span");
    symbol.className = "item-symbol";
    symbol.textContent = item.symbol;

    const name = document.createElement("span");
    name.className = "item-name";
    name.textContent = item.name;

    select.append(symbol, name);

    select.addEventListener("click", () => {
      state.selectedItemId = item.id;
      renderItemTable();
    });

    row.appendChild(select);

    if (item.other) {
      row.appendChild(document.createElement("span"));

      const input = document.createElement("input");
      input.className = "item-other-input";
      input.type = "text";
      input.maxLength = 18;
      input.value = state.otherText;
      input.placeholder = "Write anything...";

      input.addEventListener("focus", () => {
        state.selectedItemId = item.id;
        row.classList.add("active");
      });

      input.addEventListener("input", (event) => {
        state.otherText = event.target.value.slice(0, 18);
        state.selectedItemId = item.id;
      });

      row.appendChild(input);

      const color = document.createElement("input");
      color.className = "item-other-color";
      color.type = "color";
      color.value = state.otherColor;
      color.title = "Text color";

      color.addEventListener("focus", () => {
        state.selectedItemId = item.id;
        row.classList.add("active");
      });

      color.addEventListener("input", (event) => {
        state.otherColor = event.target.value;
        state.selectedItemId = item.id;
      });

      row.appendChild(color);
    } else if (item.quantity !== false && !item.erase) {
      const qty = document.createElement("input");
      qty.className = "item-qty";
      qty.type = "number";
      qty.min = "1";
      qty.step = "1";
      qty.value = Math.max(1, Number(state.quantities[item.id] || 1));
      qty.title = `Quantity of ${item.name}`;

      qty.addEventListener("focus", () => {
        state.selectedItemId = item.id;
        row.classList.add("active");
      });

      qty.addEventListener("input", (event) => {
        state.quantities[item.id] = Math.max(
          1,
          parseInt(event.target.value || "1", 10)
        );
        state.selectedItemId = item.id;
      });

      row.appendChild(qty);
    } else {
      const dash = document.createElement("input");
      dash.className = "item-qty";
      dash.value = "—";
      dash.disabled = true;
      row.appendChild(dash);
    }

    if (item.special) {
      const input = document.createElement("input");
      input.className = "item-special-input";
      input.type = "text";
      input.maxLength = 10;
      input.value = state.specialText[item.id];
      input.placeholder = "Ruby, Sun...";

      input.addEventListener("focus", () => {
        state.selectedItemId = item.id;
        row.classList.add("active");
      });

      input.addEventListener("input", (event) => {
        state.specialText[item.id] = event.target.value.slice(0, 10);
        state.selectedItemId = item.id;
      });

      row.appendChild(input);

      const suffix = document.createElement("span");
      suffix.className = "item-special-suffix";
      suffix.textContent = item.suffix;
      row.appendChild(suffix);
    }

    els.itemTable.appendChild(row);
  });
}

function selectedItem() {
  return ITEMS.find((item) => item.id === state.selectedItemId) || ITEMS[0];
}

function buildCellFromItem(item) {
  if (item.erase) return { ...EMPTY_CELL };

  if (item.other) {
    return {
      text: (state.otherText || "Other").trim().slice(0, 18),
      textColor: state.otherColor,
      bgColor: item.bg
    };
  }

  if (item.special) {
    const name = state.specialText[item.id].trim();

    return {
      text: item.short.replace("{name}", name ? `${name} ${item.suffix}` : item.suffix),
      textColor: item.color,
      bgColor: item.bg
    };
  }

  if (item.quantity === false) {
    return {
      text: item.short,
      textColor: item.color,
      bgColor: item.bg
    };
  }

  const quantity = Math.max(1, Number(state.quantities[item.id] || 1));
  const count = item.icon ? `${quantity} ${item.icon}` : quantity;

  return {
    text: item.short ? `${count}\n${item.short}` : `${count}`,
    textColor: item.color,
    bgColor: item.bg
  };
}

function applySelectedItem(index) {
  if (state.dragTouched.has(index)) return;
  state.dragTouched.add(index);

  const depth = activeDepth();
  if (!depth) return;

  depth.cells[index] = buildCellFromItem(state.pointerErase ? ERASE_ITEM : selectedItem());
  scheduleSave();
  renderGrid();
}

function addDepth() {
  const name = prompt("New depth name:", `Depth ${state.depths.length + 1}`);
  if (name === null) return;

  const depth = {
    id: uid(),
    name: name.trim() || `Depth ${state.depths.length + 1}`,
    cells: makeEmptyCells()
  };

  state.depths.push(depth);
  state.activeDepthId = depth.id;
  scheduleSave();
  renderAll();
}

function duplicateDepth() {
  const source = activeDepth();
  if (!source) return;

  const copy = {
    id: uid(),
    name: `${source.name} copy`,
    cells: source.cells.map((cell) => ({ ...cell }))
  };

  state.depths.push(copy);
  state.activeDepthId = copy.id;
  scheduleSave();
  renderAll();
}

function renameDepth() {
  const depth = activeDepth();
  if (!depth) return;

  const name = prompt("New name:", depth.name);
  if (name === null) return;

  depth.name = name.trim() || depth.name;
  scheduleSave();
  renderAll();
}

function deleteDepth() {
  if (state.depths.length === 1) {
    alert("Keep at least one depth.");
    return;
  }

  const depth = activeDepth();
  if (!depth || !confirm(`Delete "${depth.name}"?`)) return;

  const index = state.depths.findIndex((item) => item.id === depth.id);
  state.depths.splice(index, 1);
  state.activeDepthId = state.depths[Math.max(0, index - 1)].id;
  scheduleSave();
  renderAll();
}

function clearDepth() {
  const depth = activeDepth();
  if (!depth || !confirm(`Clear all cells in "${depth.name}"?`)) return;

  depth.cells = makeEmptyCells();
  scheduleSave();
  renderGrid();
}

function renderVersionSelect() {
  els.versionSelect.innerHTML = "";

  state.versions.forEach((version, index) => {
    const option = document.createElement("option");
    option.value = version;
    option.textContent = index === 0 ? `${version} (latest)` : version;
    els.versionSelect.appendChild(option);
  });

  els.versionSelect.value = state.version || "";
  els.versionSelect.disabled = state.versions.length === 0;
  els.newVersionBtn.disabled = !state.version;
}

async function switchVersion(version) {
  if (version === state.version) return;

  const current = activeDepth();

  // whatever was painted on the version being left goes to that version first,
  // and a version whose last save failed is not left: its changes live only on this page
  if ((await flushSave()) === false) {
    els.versionSelect.value = state.version;
    toast(`Version ${state.version} is not saved yet. Start server.js, paint once more, then switch.`);
    return;
  }

  let depths;

  try {
    depths = await fetchDepths(version);
  } catch (error) {
    console.error(error);
    els.versionSelect.value = state.version;
    toast(`Can't read version ${version}. Still on ${state.version}.`);
    return;
  }

  state.version = version;
  state.depths = depths;
  const same = current ? depths.find((depth) => depth.name === current.name) : null;
  state.activeDepthId = (same || depths[0]).id;
  setVersionInUrl(version);
  setSaveState("Loaded");
  renderAll();
}

// a new game update usually moves only part of the dungeon, so it starts as a copy
async function createVersion() {
  const answer = prompt(
    `New version number, for example 8.5.1. It starts as a copy of ${state.version}.`
  );
  if (answer === null) return;

  const version = answer.trim();

  if (!VERSION_ID.test(version)) {
    alert("A version is numbers separated by dots, like 8.5.1.");
    return;
  }

  if (state.versions.includes(version)) {
    alert(`Version ${version} already exists. Pick it in the Version menu.`);
    return;
  }

  // same rule as switching: unsaved changes stay with the version they were painted on
  if ((await flushSave()) === false) {
    toast(`Version ${state.version} is not saved yet. Start server.js, paint once more, then add the version.`);
    return;
  }

  const currentName = activeDepth()?.name;
  const source = state.version;

  state.version = version;
  // new ids: an old link to a depth must keep opening the version it was shared from
  state.depths = state.depths.map((depth) => ({
    id: uid(),
    name: depth.name,
    cells: depth.cells.map((cell) => ({ ...cell }))
  }));
  state.activeDepthId = (state.depths.find((depth) => depth.name === currentName) || state.depths[0]).id;
  // the server sends back the sorted list once the file is written
  state.versions = [version, ...state.versions];

  setVersionInUrl(version);
  renderAll();
  // written at once: the version only exists for the viewer once its file is on disk
  scheduleSave();
  if (await flushSave()) toast(`Version ${version} created as a copy of ${source}.`);
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.hidden = false;
  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    els.toast.hidden = true;
  }, 2300);
}

function renderAll() {
  renderVersionSelect();
  renderDepthList();
  renderDepthTitle();
  renderGrid();
  renderItemTable();
}

function cache() {
  [
    "saveState",
    "depthList",
    "depthTitle",
    "tileCount",
    "newDepthBtn",
    "duplicateDepthBtn",
    "renameDepthBtn",
    "deleteDepthBtn",
    "clearDepthBtn",
    "grid",
    "itemTable",
    "toast",
    "versionSelect",
    "newVersionBtn"
  ].forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function bind() {
  els.newDepthBtn.addEventListener("click", addDepth);
  els.duplicateDepthBtn.addEventListener("click", duplicateDepth);
  els.renameDepthBtn.addEventListener("click", renameDepth);
  els.deleteDepthBtn.addEventListener("click", deleteDepth);
  els.clearDepthBtn.addEventListener("click", clearDepth);
  els.versionSelect.addEventListener("change", () => switchVersion(els.versionSelect.value));
  els.newVersionBtn.addEventListener("click", createVersion);
}

async function init() {
  cache();
  buildGrid();
  bind();
  await loadInitialData();
  renderAll();
}

document.addEventListener("DOMContentLoaded", init);
