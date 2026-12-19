"use strict";

// Checks the maps: maps/versions.json, then every version file it lists, with the same rules
// server.js applies when the editor saves.
// Run it before opening a pull request that touches the maps: node scripts/check-depths.js

const fs = require("node:fs");
const path = require("node:path");
const { isVersionId, compareVersions } = require("../lib/versions");

const MAPS_DIR = path.join(__dirname, "..", "maps");
const GRID_SIZE = 9;
const CELL_COUNT = GRID_SIZE * GRID_SIZE;
const MAX_TEXT = 32;

const errors = [];
const warnings = [];

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(path.join(MAPS_DIR, file), "utf8"));
  } catch (error) {
    errors.push(`maps/${file}: ${error.code === "ENOENT" ? "missing" : `not valid JSON (${error.message})`}`);
    return null;
  }
}

function checkVersionFile(version, data) {
  const file = `maps/${version}.json`;

  if (Number(data.gridSize) !== GRID_SIZE) errors.push(`${file}: gridSize must be ${GRID_SIZE}`);

  if (!Array.isArray(data.depths) || data.depths.length === 0) {
    errors.push(`${file}: depths must be a non-empty array`);
    return 0;
  }

  const ids = new Set();
  const names = new Set();

  data.depths.forEach((depth, index) => {
    const where = `${file} depth ${index + 1}`;

    if (typeof depth?.id !== "string" || typeof depth?.name !== "string") {
      errors.push(`${where}: needs a string id and a string name`);
      return;
    }

    if (ids.has(depth.id)) errors.push(`${where}: duplicate id ${depth.id}`);
    if (names.has(depth.name)) warnings.push(`${where}: another depth is already named "${depth.name}"`);
    ids.add(depth.id);
    names.add(depth.name);

    if (!Array.isArray(depth.cells) || depth.cells.length !== CELL_COUNT) {
      errors.push(`${file} ${depth.name}: needs exactly ${CELL_COUNT} cells`);
      return;
    }

    depth.cells.forEach((cell, cellIndex) => {
      const coord = `${String.fromCharCode(65 + (cellIndex % GRID_SIZE))}${Math.floor(cellIndex / GRID_SIZE) + 1}`;

      if (typeof cell?.text !== "string") {
        errors.push(`${file} ${depth.name} ${coord}: text must be a string`);
      } else if (cell.text.length > MAX_TEXT) {
        // the viewer cuts cell text at 32 characters when it loads
        warnings.push(`${file} ${depth.name} ${coord}: text is longer than ${MAX_TEXT} characters and will be cut`);
      }
    });
  });

  return data.depths.length;
}

const list = readJson("versions.json");
const versions = Array.isArray(list?.versions) ? list.versions : [];
const report = [];

if (list && versions.length === 0) errors.push("maps/versions.json: versions must be a non-empty array");

versions.forEach((version, index) => {
  if (!isVersionId(version)) {
    errors.push(`maps/versions.json: "${version}" is not a version (digits and dots, like 8.4.2)`);
    return;
  }

  if (versions.indexOf(version) !== index) errors.push(`maps/versions.json: ${version} is listed twice`);
  if (index > 0 && isVersionId(versions[index - 1]) && compareVersions(versions[index - 1], version) > 0) {
    errors.push(`maps/versions.json: list the newest first (${version} comes before ${versions[index - 1]})`);
  }

  const data = readJson(`${version}.json`);
  if (data) report.push(`${version} (${checkVersionFile(version, data)} depths)`);
});

// a map nobody can pick is a map nobody sees
fs.readdirSync(MAPS_DIR)
  .filter((file) => file.endsWith(".json") && file !== "versions.json")
  .forEach((file) => {
    if (!versions.includes(file.slice(0, -".json".length))) {
      errors.push(`maps/${file}: not listed in maps/versions.json`);
    }
  });

warnings.forEach((message) => console.warn(`warning: ${message}`));

if (errors.length > 0) {
  errors.forEach((message) => console.error(`error: ${message}`));
  process.exit(1);
}

console.log(`maps ok: ${report.join(", ")}, ${CELL_COUNT} cells each`);
