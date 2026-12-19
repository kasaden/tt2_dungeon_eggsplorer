"use strict";

// Turns one tab of the community spreadsheet, exported as CSV, into a version of the dungeon.
//   node scripts/import-csv.js "<tab>.csv" 8.4.2             writes maps/8.4.2.json and lists it
//   node scripts/import-csv.js "<tab>.csv" 8.4.2 --out x.json writes x.json only
// The shorthands are the ones of the sheet's Legends tab. One it does not know stops the import:
// a tile is never guessed.

const fs = require("node:fs");
const path = require("node:path");
const { isVersionId, addVersion } = require("../lib/versions");

const GRID_SIZE = 9;
const COLUMNS = "ABCDEFGHI";
const MAPS_DIR = path.join(__dirname, "..", "maps");
const BG = "#59627f";
const EMPTY = { text: "", textColor: "#ffffff", bgColor: "#34363c" };

// the colours are the ones the editor paints with, ITEMS in edit.js
const COUNTED = [
  [/^(\d+) FS$/, (n) => `${n} 🔥`, "#f0a22e"],
  [/^(\d+) dias$/, (n) => `${n} 💎`, "#54d7ef"],
  [/^(\d+) shards$/, (n) => `${n}\nCrafting Shards`, "#dca84b"],
  [/^(\d+) eggs?$/, (n) => `${n}\nPet Eggs`, "#9dd49d"],
  [/^(\d+) SP$/, (n) => `${n}\nSkill Points`, "#e5c95b"],
  [/^(\d+) Perk Tickets?$/, (n) => `${n}\nPerk Tickets`, "#e996a9"],
  [/^(\d+) Wild Cards?$/, (n) => `${n}\nRaid Wild Cards`, "#ca91da"],
  [/^(\d+) Cards$/, (n) => `${n}\nCard Fragments`, "#d0b6ea"]
];

const NAMED = {
  "Fortune Weapon": ["Fortune Hero Weapon", "#92bfe5"],
  "Fortune Scroll": ["Fortune Hero Scroll", "#b9a0dc"],
  // the Legends tab: "Equip" is a normal equipment drop
  Equip: ["Normal Equipment", "#ffffff"],
  "Event Equip": ["Event Equipment", "#e3949f"],
  "Rare Equip": ["Rare Equipment", "#80aee0"],
  "Legend Equip": ["Legendary Equipment", "#dba34b"],
  "Mythic Equip": ["Mythic Equipment", "#b891d4"],
  "Unique Equip": ["Unique Equipment", "#76cbc2"],
  X: ["🔓\nLock-free", "#a3d2af"],
  "⇧": ["↑", "#ffffff"],
  "⇩": ["↓", "#ffffff"],
  Start: ["🚩\nStart", "#ffffff"],
  "?": ["❓\nUnknown", "#c9ccd6"]
};

// the keys and locks the Legends tab names; a misspelt one is refused, not turned into a new key
const SPECIAL_KEY_COLOR = "#b69bd5";
const KEY_COLORS = {
  Silver: "#d6d6d7",
  Gold: "#dfb654",
  Titan: SPECIAL_KEY_COLOR,
  Emerald: SPECIAL_KEY_COLOR,
  Sapphire: SPECIAL_KEY_COLOR,
  Ruby: SPECIAL_KEY_COLOR,
  Moon: SPECIAL_KEY_COLOR,
  Sun: SPECIAL_KEY_COLOR
};

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;
  const source = text.replace(/^﻿/, "");

  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];

    if (quoted) {
      if (char === '"' && source[i + 1] === '"') {
        field += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && source[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function isHeader(row, column) {
  return [...COLUMNS].every((letter, offset) => (row[column + offset] || "").trim() === letter);
}

function extractDepths(rows) {
  const depths = [];

  rows.forEach((row, rowIndex) => {
    const column = row.findIndex((cell, index) => cell.trim() === "A" && isHeader(row, index));
    if (column < 1) return;

    const block = rows.slice(rowIndex + 1, rowIndex + 1 + GRID_SIZE);
    const where = `grid header on CSV line ${rowIndex + 1}`;

    block.forEach((line, offset) => {
      if ((line[column - 1] || "").trim() !== String(offset + 1)) {
        throw new Error(`${where}: row ${offset + 1} is not numbered ${offset + 1}`);
      }
    });

    if (block.length !== GRID_SIZE) throw new Error(`${where}: fewer than ${GRID_SIZE} rows`);

    const name = block
      .flatMap((line) => line.slice(0, column - 1))
      .map((cell) => cell.trim())
      .find((cell) => /^Depth \d+$/.test(cell));

    if (!name) throw new Error(`${where}: no "Depth N" name left of the grid`);

    depths.push({
      name,
      grid: block.map((line) => [...COLUMNS].map((_, offset) => (line[column + offset] || "").trim()))
    });
  });

  return depths;
}

function tile(text, textColor) {
  return { text, textColor, bgColor: BG };
}

function convertTile(raw) {
  const text = raw.trim();
  if (!text) return { ...EMPTY };

  if (NAMED[text]) return tile(...NAMED[text]);

  for (const [pattern, label, color] of COUNTED) {
    const match = text.match(pattern);
    if (match) return tile(label(match[1]), color);
  }

  const key = text.match(/^([A-Z][a-z]+) (Key|Lock)$/);
  if (key && KEY_COLORS[key[1]]) {
    const icon = key[2] === "Key" ? "🔑" : "🔒";
    return tile(`${icon}\n${text}`, KEY_COLORS[key[1]]);
  }

  return null;
}

function buildVersion(depths, idPrefix) {
  const unknown = [];

  const converted = depths.map((depth) => {
    const cells = depth.grid.flatMap((line, row) =>
      line.map((text, column) => {
        const cell = convertTile(text);
        if (!cell) unknown.push(`${depth.name} ${COLUMNS[column]}${row + 1}: unknown tile "${text}"`);
        return cell;
      })
    );

    return { id: `depth-${idPrefix}-${depth.name.match(/\d+$/)[0]}`, name: depth.name, cells };
  });

  if (unknown.length > 0) {
    throw new Error(`${unknown.length} tile(s) not imported:\n${unknown.join("\n")}`);
  }

  return { version: 1, gridSize: GRID_SIZE, depths: converted };
}

function writeJson(file, data) {
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function main(args) {
  const outIndex = args.indexOf("--out");
  const out = outIndex >= 0 ? args[outIndex + 1] : null;
  const [csvFile, version] = args.filter((_, index) => outIndex < 0 || (index !== outIndex && index !== outIndex + 1));

  if (!csvFile || !isVersionId(version) || (outIndex >= 0 && !out)) {
    throw new Error('usage: node scripts/import-csv.js "<tab>.csv" <version, like 8.4.2> [--out <file>]');
  }

  const data = buildVersion(extractDepths(parseCsv(fs.readFileSync(csvFile, "utf8"))), version.replace(/\./g, ""));
  if (data.depths.length === 0) throw new Error("no depth grid found in that CSV");

  if (out) {
    writeJson(out, data);
    console.log(`wrote ${out}: ${data.depths.length} depths`);
    return;
  }

  const target = path.join(MAPS_DIR, `${version}.json`);
  if (fs.existsSync(target)) {
    throw new Error(`maps/${version}.json already exists; remove it first if you mean to replace it`);
  }

  const listFile = path.join(MAPS_DIR, "versions.json");
  const list = JSON.parse(fs.readFileSync(listFile, "utf8"));

  writeJson(target, data);
  writeJson(listFile, { ...list, versions: addVersion(list.versions, version) });
  console.log(`wrote maps/${version}.json: ${data.depths.length} depths, listed in maps/versions.json`);
}

if (require.main === module) {
  try {
    main(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = { parseCsv, extractDepths, convertTile, buildVersion };
