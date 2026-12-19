"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { parseCsv, extractDepths, convertTile, buildVersion } = require("../scripts/import-csv");

const EMPTY = { text: "", textColor: "#ffffff", bgColor: "#34363c" };
const BG = "#59627f";

// one depth block laid out the way the community sheet lays it: name in column B,
// row numbers in column C, the grid in D to L, a summary further right that must be ignored
function sheetCsv(name, tiles) {
  const lines = [
    ",,,,,,,,,,,,,Fire Stones,Diamonds",
    ",,,A,B,C,D,E,F,G,H,I,,,24,Fire Stones"
  ];

  for (let row = 1; row <= 9; row += 1) {
    const cells = Array.from({ length: 9 }, (_, column) => tiles[`${"ABCDEFGHI"[column]}${row}`] || "");
    const quoted = cells.map((cell) => (/[",\n]/.test(cell) ? `"${cell.replace(/"/g, '""')}"` : cell));
    lines.push([row === 4 ? "31" : "", row === 5 ? name : "", String(row), ...quoted, "", "", "3", "Silver Keys"].join(","));
  }

  return lines.join("\r\n");
}

test("parseCsv reads quoted cells holding commas, line breaks and doubled quotes", () => {
  assert.deepEqual(parseCsv('a,"b\nc",d\r\n"x""y",,z'), [
    ["a", "b\nc", "d"],
    ['x"y', "", "z"]
  ]);
});

test("parseCsv ignores a byte order mark and a trailing line break", () => {
  assert.deepEqual(parseCsv("﻿a,b\r\n"), [["a", "b"]]);
});

test("extractDepths finds a block, its name and its 81 tiles", () => {
  const depths = extractDepths(parseCsv(sheetCsv("Depth 7", { A1: "6 FS", B2: "X", I9: "⇩" })));

  assert.equal(depths.length, 1);
  assert.equal(depths[0].name, "Depth 7");
  assert.equal(depths[0].grid[0][0], "6 FS");
  assert.equal(depths[0].grid[1][1], "X");
  assert.equal(depths[0].grid[8][8], "⇩");
  assert.equal(depths[0].grid.flat().filter(Boolean).length, 3);
});

test("extractDepths stops on a block with no depth name", () => {
  assert.throws(() => extractDepths(parseCsv(sheetCsv("", { A1: "6 FS" }))), /no "Depth N" name/);
});

test("buildVersion turns the block into a depths file", () => {
  const data = buildVersion(extractDepths(parseCsv(sheetCsv("Depth 7", { A1: "6 FS", B2: "X", I9: "⇩" }))), "842");

  assert.equal(data.version, 1);
  assert.equal(data.gridSize, 9);
  assert.equal(data.depths[0].id, "depth-842-7");
  assert.equal(data.depths[0].name, "Depth 7");
  assert.equal(data.depths[0].cells.length, 81);
  assert.deepEqual(data.depths[0].cells[0], { text: "6 🔥", textColor: "#f0a22e", bgColor: BG });
  assert.deepEqual(data.depths[0].cells[10], { text: "🔓\nLock-free", textColor: "#a3d2af", bgColor: BG });
  assert.deepEqual(data.depths[0].cells[80], { text: "↓", textColor: "#ffffff", bgColor: BG });
  assert.deepEqual(data.depths[0].cells[1], EMPTY);
});

test("buildVersion names every tile it cannot read, and builds nothing", () => {
  const depths = extractDepths(parseCsv(sheetCsv("Depth 7", { E4: "5 dusts", A9: "Event Avatar" })));

  assert.throws(
    () => buildVersion(depths, "842"),
    (error) =>
      error.message.includes('Depth 7 E4: unknown tile "5 dusts"') &&
      error.message.includes('Depth 7 A9: unknown tile "Event Avatar"')
  );
});

test("convertTile reads every shorthand of the sheet's Legends tab", () => {
  const cases = [
    ["6 FS", "6 🔥", "#f0a22e"],
    ["5 dias", "5 💎", "#54d7ef"],
    ["5 shards", "5\nCrafting Shards", "#dca84b"],
    ["1 egg", "1\nPet Eggs", "#9dd49d"],
    ["3 eggs", "3\nPet Eggs", "#9dd49d"],
    ["1 SP", "1\nSkill Points", "#e5c95b"],
    ["10 Perk Ticket", "10\nPerk Tickets", "#e996a9"],
    ["20 Perk Tickets", "20\nPerk Tickets", "#e996a9"],
    ["5 Wild Cards", "5\nRaid Wild Cards", "#ca91da"],
    ["1 Wild Card", "1\nRaid Wild Cards", "#ca91da"],
    ["5 Cards", "5\nCard Fragments", "#d0b6ea"],
    ["Fortune Weapon", "Fortune Hero Weapon", "#92bfe5"],
    ["Fortune Scroll", "Fortune Hero Scroll", "#b9a0dc"],
    ["Equip", "Normal Equipment", "#ffffff"],
    ["Event Equip", "Event Equipment", "#e3949f"],
    ["Rare Equip", "Rare Equipment", "#80aee0"],
    ["Legend Equip", "Legendary Equipment", "#dba34b"],
    ["Mythic Equip", "Mythic Equipment", "#b891d4"],
    ["Unique Equip", "Unique Equipment", "#76cbc2"],
    ["Silver Key", "🔑\nSilver Key", "#d6d6d7"],
    ["Silver Lock", "🔒\nSilver Lock", "#d6d6d7"],
    ["Gold Key", "🔑\nGold Key", "#dfb654"],
    ["Gold Lock", "🔒\nGold Lock", "#dfb654"],
    ["Sapphire Key", "🔑\nSapphire Key", "#b69bd5"],
    ["Titan Lock", "🔒\nTitan Lock", "#b69bd5"],
    ["X", "🔓\nLock-free", "#a3d2af"],
    ["⇧", "↑", "#ffffff"],
    ["⇩", "↓", "#ffffff"],
    ["Start", "🚩\nStart", "#ffffff"],
    ["?", "❓\nUnknown", "#c9ccd6"]
  ];

  cases.forEach(([sheet, text, textColor]) => {
    assert.deepEqual(convertTile(sheet), { text, textColor, bgColor: BG }, sheet);
  });
});

test("convertTile leaves an empty tile empty", () => {
  assert.deepEqual(convertTile(""), EMPTY);
  assert.deepEqual(convertTile("   "), EMPTY);
});

test("convertTile refuses a shorthand it does not know rather than guess", () => {
  for (const unknown of ["5 dusts", "PoS Perk", "Event Frame", "3 FS extra", "Key", "Silvr Key", "Diamond Lock"]) {
    assert.equal(convertTile(unknown), null, unknown);
  }
});
