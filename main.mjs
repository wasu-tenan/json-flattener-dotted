// Fastest nested JSON flattener to dotted CSV (path-trie edition).
//
// Design, aimed at sparse tables (the practice input has 912 columns
// but only about 11 filled cells per row, so most of the output is
// commas):
//
// 1. Parse the input once with JSON.parse.
// 2. Walk each row through a path trie. Every distinct dotted path
//    is built and interned exactly once; later rows reach the same
//    column by looking up short keys in small dictionaries instead
//    of rebuilding and rehashing the whole dotted string per cell.
//    A canonical map from full path to trie node makes a dotted key
//    ({"a.b": 1}) and the nested path ({"a": {"b": 2}}) land on the
//    same node, so they share one column. Dictionaries have no
//    prototype, so "__proto__" and "constructor" are ordinary keys.
// 3. Store rows sparse: two flat arrays of column ids and cell text,
//    only for cells that print something. Null and empty-string
//    cells still register their column but need no storage, because
//    the comma runs around the printed cells already account for
//    every empty field.
// 4. Sort the column names once, in JavaScript's default UTF-16
//    string order, then insertion-sort each row's handful of cells
//    by output position and emit the row as cached comma runs for
//    the empty gaps plus the present values, joined in one string.
//
// A field is quoted exactly when it holds a comma, a double quote,
// a line feed or a carriage return, with inner quotes doubled.
// Arrays stay as compact JSON text; nested plain objects flatten;
// an empty object names no column.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const inputDir = process.argv[2] || '/input';
const outputDir = process.argv[3] || '/output';
const inputName = readdirSync(inputDir)[0];
const rows = JSON.parse(readFileSync(inputDir + '/' + inputName, 'utf8'));

const needsQuotes = /[",\r\n]/;

function quoteField(text) {
  if (!needsQuotes.test(text)) return text;
  if (text.indexOf('"') === -1) return '"' + text + '"';
  return '"' + text.replaceAll('"', '""') + '"';
}

const columnNames = [];
const canonicalNode = Object.create(null);
const rootNode = { children: Object.create(null), id: -1, path: '' };

function childNode(node, key) {
  let child = node.children[key];
  if (child !== undefined) return child;
  const path = node.path === '' ? key : node.path + '.' + key;
  child = canonicalNode[path];
  if (child === undefined) {
    child = { children: Object.create(null), id: -1, path };
    canonicalNode[path] = child;
  }
  node.children[key] = child;
  return child;
}

const cellIds = [];
const cellTexts = [];
const rowStarts = [0];

function walk(object, node) {
  for (const key in object) {
    const value = object[key];
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      walk(value, childNode(node, key));
      continue;
    }
    const leaf = childNode(node, key);
    if (leaf.id === -1) {
      leaf.id = columnNames.length;
      columnNames.push(leaf.path);
    }
    if (value === null || value === '') continue;
    let text;
    if (typeof value === 'string') text = quoteField(value);
    else if (typeof value === 'object') text = quoteField(JSON.stringify(value));
    else text = String(value);
    cellIds.push(leaf.id);
    cellTexts.push(text);
  }
}

for (let i = 0; i < rows.length; i++) {
  walk(rows[i], rootNode);
  rowStarts.push(cellIds.length);
}

const columnCount = columnNames.length;
const sortedNames = columnNames.slice().sort();
const positionOf = new Int32Array(columnCount);
for (let i = 0; i < columnCount; i++) {
  positionOf[canonicalNode[sortedNames[i]].id] = i;
}

// Comma runs are cached on first use: gap widths repeat a lot, and
// most widths never occur, so building every run up front is waste.
const commaRuns = [''];
function commaRun(width) {
  let run = commaRuns[width];
  if (run === undefined) run = commaRuns[width] = ','.repeat(width);
  return run;
}

const parts = [sortedNames.map(quoteField).join(','), '\n'];

for (let row = 0; row < rows.length; row++) {
  const start = rowStarts[row];
  const end = rowStarts[row + 1];

  // Insertion sort of this row's cells by output position; rows
  // hold only a handful of printed cells, so this beats a
  // comparator-driven Array.sort.
  for (let i = start + 1; i < end; i++) {
    const id = cellIds[i];
    const position = positionOf[id];
    if (positionOf[cellIds[i - 1]] <= position) continue;
    const text = cellTexts[i];
    let j = i - 1;
    while (j >= start && positionOf[cellIds[j]] > position) {
      cellIds[j + 1] = cellIds[j];
      cellTexts[j + 1] = cellTexts[j];
      j--;
    }
    cellIds[j + 1] = id;
    cellTexts[j + 1] = text;
  }

  if (start === end) {
    parts.push(commaRun(columnCount > 0 ? columnCount - 1 : 0), '\n');
    continue;
  }
  let previous = -1;
  for (let i = start; i < end; i++) {
    const position = positionOf[cellIds[i]];
    parts.push(commaRun(previous === -1 ? position : position - previous));
    parts.push(cellTexts[i]);
    previous = position;
  }
  parts.push(commaRun(columnCount - 1 - previous), '\n');
}

const outputName = inputName.endsWith('.in')
  ? inputName.slice(0, -3) + '.out'
  : inputName + '.out';
writeFileSync(outputDir + '/' + outputName, parts.join(''));
