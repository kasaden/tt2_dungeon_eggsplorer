"use strict";

// One version of the dungeon per game update: "8.4.2", "8.1.2". The id is also a file name
// (maps/<id>.json), so it is kept to digits and dots and nothing else.

const VERSION_ID = /^\d+(\.\d+)*$/;

function isVersionId(id) {
  return typeof id === "string" && VERSION_ID.test(id);
}

// negative when a is the newer one, so a plain sort lists the newest first
function compareVersions(a, b) {
  const left = a.split(".").map(Number);
  const right = b.split(".").map(Number);
  const length = Math.max(left.length, right.length);

  for (let i = 0; i < length; i += 1) {
    // a missing part is older: 8.4 comes after 8.4.2
    const difference = (right[i] ?? -1) - (left[i] ?? -1);
    if (difference !== 0) return difference;
  }

  return 0;
}

function addVersion(list, id) {
  if (!isVersionId(id)) throw new Error(`invalid version: ${id}`);
  if (list.includes(id)) return [...list];

  return [...list, id].sort(compareVersions);
}

module.exports = { isVersionId, compareVersions, addVersion };
