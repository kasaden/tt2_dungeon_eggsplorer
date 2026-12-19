"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { isVersionId, compareVersions, addVersion } = require("../lib/versions");

test("isVersionId accepts numbers separated by dots", () => {
  assert.equal(isVersionId("8.4.2"), true);
  assert.equal(isVersionId("8"), true);
  assert.equal(isVersionId("8.10"), true);
});

test("isVersionId refuses anything that could leave the maps folder or read oddly", () => {
  for (const bad of ["", "8.", ".8", "../x", "8.4.2 ", "v8", "8..4", "8/4", null, undefined, 8]) {
    assert.equal(isVersionId(bad), false, `expected ${JSON.stringify(bad)} to be refused`);
  }
});

test("compareVersions sorts the newest first, number by number", () => {
  assert.deepEqual(
    ["8.1.2", "8.10", "8.4", "8.4.2", "7.22.1"].sort(compareVersions),
    ["8.10", "8.4.2", "8.4", "8.1.2", "7.22.1"]
  );
});

test("addVersion puts a new version in its place", () => {
  assert.deepEqual(addVersion(["8.1.2"], "8.4.2"), ["8.4.2", "8.1.2"]);
  assert.deepEqual(addVersion(["8.4.2", "7.11"], "8.1.2"), ["8.4.2", "8.1.2", "7.11"]);
});

test("addVersion keeps a version that is already listed once", () => {
  assert.deepEqual(addVersion(["8.4.2", "8.1.2"], "8.4.2"), ["8.4.2", "8.1.2"]);
});

test("addVersion leaves the list it was given untouched", () => {
  const list = ["8.1.2"];
  addVersion(list, "8.4.2");
  assert.deepEqual(list, ["8.1.2"]);
});

test("addVersion refuses an invalid version", () => {
  assert.throws(() => addVersion([], "x"), /invalid version/);
});
