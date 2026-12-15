# json-flattener-dotted — 912 columns, 11 cells a row, comma runs do the rest

One pass over the parsed rows through a path trie: each distinct dotted
path is built and interned exactly once, every later row reuses the
column id by walking short keys. Rows are stored sparse (only the cells
that are present), column names are sorted once with JavaScript's
default UTF-16 string order, and each output row is emitted as
precomputed comma runs for the empty gaps plus the present values, so a
row with 11 filled cells among 912 columns costs about 23 string parts
instead of 912 field writes. Fields are quoted exactly when they hold a
comma, a double quote, LF or CR; arrays stay as compact JSON text;
`__proto__` and `constructor` keys work because column storage never
uses a plain object keyed by column name.

On the 812 KB practice input (1,008 rows, 912 columns, 10,941 cells,
1.46 MB of CSV) the entry is byte-identical to the reference output.
Local timing (Node 24, this machine, median of 11 whole-process runs,
Node start included) is recorded in the commit history; the grader's
dev board bar is 140 ms CPU at #1 and 700 ms at #10.

Run it the way the grader does: `node main.ts` reads the only file in
`/input` and writes `/output/<id>.out`.

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/wasu-tenan/json-flattener-dotted/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/wasu-tenan/json-flattener-dotted/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
