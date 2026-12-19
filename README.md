# tt2_dungeon_eggsplorer

Community maps for the Tap Titans 2 Dungeon Eggsplorer event: the path through each depth
and what it drops along the way.

**Site:** https://kasaden.github.io/tt2_dungeon_eggsplorer/

The maps are rebuilt from the [community spreadsheet](https://docs.google.com/spreadsheets/d/1hbrPgt0tHw-fJSjUZ6PY56TLY6uEIxX-lImWFQnKDos/edit?gid=1900671761#gid=1900671761). Two pages share the same data:
`index.html` is the public read-only viewer, `edit.html` is the editor and only runs locally.

## Versions

The dungeon changes with game updates, so the site keeps one map per version, the way the
spreadsheet keeps one tab per version. The **Version** menu at the top switches between them and
opens on the latest. Switching keeps you on the same depth when the other version has it, and
falls back to the Overview when it does not.

Add `?v=8.1.2` to the URL to link a version. Links without it open the latest version, except an
older link to a single depth, which still opens the version that depth belongs to.

## Reading a map

Each depth is a 9x9 grid, columns A to I, rows 1 to 9. A cell shows what you find there,
with the amount on the first line.

| Tile | Meaning |
| --- | --- |
| `↑` `↓` | Move to the next or previous depth |
| `🚩` Start | Where the event begins, on depth 1 only |
| `🔒` Silver / Gold / named Lock | Blocked, needs the matching key |
| `🔑` Silver / Gold / named Key | Opens the matching lock |
| A shut door | Lock-free, a tile with no lock on it |
| A shut door behind bars | Takes time, the game opens it a few days later |
| A stone block with a `?` carved in | Unknown, behind a lock nobody has opened yet |
| Event Bundle | One event equipment plus Fire Stones and Diamonds, amounts vary |

Those last three are drawn rather than written, the way the game shows them, so the tile carries
no label; hover it to read the name. Lock-free and Takes time are the same door, once shut and
once shut behind bars, because the second one is the first with a wait in front of it. Fire
Stones and Diamonds are drawn too: the icon fills the tile and the amount sits across its foot.

The table beside the grid totals the rewards, either for the depth on screen or for the whole
dungeon. Locks and the markers above are left out of it: you spend keys on locks, you do not
collect them.

The count next to the depth name is how many tiles the depth holds. The `↑` and `🚩` Start do not
count: you land on them, coming from the depth above or starting the run, you never walk onto them.

Add `?depth=<id>` to the URL to link a single depth, and `&cell=D6` to open it on one tile.

## The Overview

`Overview` sits at the top of the depth list, ahead of `Depth 1`, and is where the site opens.
It reads the whole dungeon at once: a row of counts, then every item the dungeon holds with two
numbers side by side.

**Total** is how much you collect. **Tiles** is how many tiles you have to walk on to collect it.
They are not the same number: 500 Perk Tickets sit on 25 tiles, while 27 Skill Points sit on 27.

Open an item and its tiles appear grouped by depth. Click a depth name to go there, or click a
coordinate to go there with that tile ringed in gold for a few seconds. So the question "I want
Skill Points, where do I go" is two clicks.

The counts at the top are Depths, Mapped tiles, Reward tiles, Items, Keys, Locks and Unknown.
Mapped tiles is every tile of every depth, the `↑` and Start left out, the same count the depth
headings show. Reward tiles is the part of them that drops something, so keys are in it and locks
are not.

Add `?depth=overview` to link the page.

## Editing the maps

The editor writes the map of the version on screen, `maps/<version>.json`, on disk as you paint,
so it needs the local server (Node.js 18 or newer, nothing to install):

```bash
node server.js
```

Then open <http://127.0.0.1:4173/edit.html>. Pick the version in the **Version** menu at the top,
then an item in the palette, set a quantity if it takes one, then click or drag on the grid. The
right button erases, drag included, so you do not have to reach for the Erase item to clear a few
tiles. Saves happen on their own a moment after each change; the pill at the top right goes red
if one fails. Commit and push the `maps/` folder to publish. Before opening a pull request, run
`node scripts/check-depths.js`, it checks every version the same way the editor does on save.

**+ Version** starts a new version as a copy of the one on screen: a new game update usually
moves only part of the dungeon. Give it its number, like `8.5.1`; it joins the menu at once.

Two things to know:

- Do not open `edit.html` by double-clicking it. A `file://` page has no server behind it and
  nothing will be saved. Always go through `http://127.0.0.1:4173`.
- If a file in `maps/` changed outside the editor, a `git checkout` for instance, reload the page
  before painting. The open tab still holds the old state and would write it back over the file.

`server.js` listens on `127.0.0.1` only and exists for editing. Set `PORT` to use another port.

## Importing a version from the spreadsheet

A tab of the community spreadsheet becomes a version in one command. In Google Sheets, open the
tab, then File, Download, Comma-separated values, and run:

```bash
node scripts/import-csv.js "TT2 Dungeon Eggsplorer Event map - 8.4.2 Map.csv" 8.4.2
```

It writes `maps/8.4.2.json` and adds 8.4.2 to the menu. It reads the shorthands of the sheet's
Legends tab (`5 FS`, `10 dias`, `X`, `Equip`, `Sun Key`…) and stops on any it does not know,
naming the depth and the tile, rather than guess. It will not overwrite a version that exists.
Tiles the sheet does not name stay empty: the 8.4.2 tab marks no Start, so 8.4.2 has none.

`maps/8.4.2.json` is that import, untouched. `maps/8.1.2.json` is the import of the ARCHIVE 8.1.2
tab with three tiles turned into Event Bundles by hand (Depth 1 C4, Depth 2 A4, Depth 3 E3).

## The map format

`maps/versions.json` lists the versions, newest first; the first one is where the site opens.

```json
{ "versions": ["8.4.2", "8.1.2"] }
```

Each version is a file of its own, `maps/<version>.json`:

```json
{
  "version": 1,
  "gridSize": 9,
  "depths": [
    {
      "id": "depth-1787671687528-wz10nx",
      "name": "Depth 1",
      "cells": [{ "text": "5 🔥", "textColor": "#f0a22e", "bgColor": "#59627f" }]
    }
  ]
}
```

Every depth carries exactly 81 cells, read left to right and top to bottom. Cell text is cut at
32 characters when the file loads.

The viewer holds no item table: it reads everything back out of `text`. Four shapes matter.

| Text | Counted as |
| --- | --- |
| `5 🔥` | 5 Fire Stones, name taken from `ICON_NAMES` |
| `3\nSkill Points` | 3 Skill Points |
| `🔑\nSilver Key` | one `🔑 Silver Key` |
| `Event Bundle` | one Event Bundle |

A newline splits the two lines of a cell. Anything whose label ends with an entry of `NOT_LOOT`
never reaches the totals. Editing the file by hand is fine as long as those shapes hold.

## Adapting the project

| File | Role |
| --- | --- |
| `index.html` `index.js` | Public viewer |
| `edit.html` `edit.js` | Editor, local only |
| `server.js` | Static files plus `PUT /api/maps/<version>`, which writes `maps/<version>.json` and lists a new version |
| `style.css` | Shared by both pages |
| `maps/` | The maps, one file per version, and `versions.json` |
| `lib/versions.js` | What a version number is, and their order |
| `scripts/check-depths.js` | Checks `maps/`, also run by the CI |
| `scripts/import-csv.js` | Turns a spreadsheet tab, as CSV, into a version |
| `tests/` | `node --test`, also run by the CI |
| `og-image.png` | Link preview image |

Three places to know:

- **The palette** is the `ITEMS` array at the top of `edit.js`. `name` shows in the palette,
  `short` is what lands on the cell, so a long name can still get a short label. An item without
  `quantity: false` gets a number field. `icon` puts an emoji next to that number, `other` makes
  a free text field, `special` a field whose value is placed before `suffix`.
- **The grid size** is `GRID_SIZE`, declared in `edit.js`, `index.js`, `server.js` **and** both scripts.
  All of them have to agree.
- **What is excluded from the totals** is `NOT_LOOT` in `index.js`, matched on the end of a
  label. `ICON_NAMES` next to it gives a name to cells that carry only an icon.
- **Reading a cell** happens in one place, `tileParts` in `index.js`, which turns the text into
  `{ label, quantity }`. `collectLoot` runs it over every depth and returns one entry per item,
  `{ label, total, tileCount, locations }`, where each location carries its depth, its cell index
  and its `A1` to `I9` coordinate. The Overview counts, the Overview tile lists and the reward
  table beside the grid all read that, so an item added to a depth shows up everywhere at once
  with nothing else to edit.
- **The drawn tiles** are matched on their text in both `renderGrid`, against `UNKNOWN_TILE`,
  `LOCK_FREE_TILE`, `TAKES_TIME_TILE` and `ICON_TILE`, the last one covering any `<amount>
  <icon>` cell. The art itself is in `style.css`, in plain CSS; the flame and the gem are the
  `🔥` and `💎` emoji blown up, so they follow whatever the reader's system draws for them.

## Publishing

The site is plain static files. In the repository settings, Pages, serve from the `main` branch
at the root. Pushing the `maps/` folder updates the maps.

`index.html` holds two absolute URLs, `og:url` and `og:image`, used by Discord and the like to
build a link preview. Fix both if the address ever changes; a relative path will not do.

## Contributing

Map fixes are the most useful contribution, and you do not need to write code for them: open an
issue with a screenshot of the game, or fix the tile yourself in the editor and send a pull
request. [CONTRIBUTING.md](CONTRIBUTING.md) walks through both, and through the few rules for
code changes (plain files, no dependency, one place that reads a cell).

## License

The code is MIT, see `LICENSE`. The maps in `maps/` are not covered by it: they come from
the community spreadsheet linked above and belong to the people credited below.

## Credits

Thanks to rawrzcookie and ミケ for the spreadsheet, and to Maxxximka and Leo for the data.

Unofficial. Tap Titans 2 is a trademark of Game Hive Corp. This project is not affiliated with
or endorsed by Game Hive.
