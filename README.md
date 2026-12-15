# fastest-json-flattener-dotted-csv

[![make.fun · u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![rank](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/TvvT0712-nb/fastest-json-flattener-dotted-csv/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)
[![reward](https://make.fun/badge/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce/TvvT0712-nb/fastest-json-flattener-dotted-csv/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce)

Flattens a JSON array of nested objects into a dotted-column CSV table, as fast as possible. Bounty: https://make.fun/bounty/u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce

`main.ts` (plain JavaScript, Node 22, standard library only) reads the only file in the input directory (`MAKEFUN_INPUT_DIR`, default `/input`) and writes the table to the output directory (`MAKEFUN_OUTPUT_DIR`, default `/output`). Nested plain objects become dotted columns (`user.name`); arrays stay whole as compact JSON; columns are sorted in JavaScript's default string order; fields are quoted exactly when they hold a comma, quote, LF or CR, with inner quotes doubled; every line ends with one LF.

Speed comes from a key-path trie (each distinct column name is built once, dotted keys and nested paths resolving to the same column), per-row flat pair lists, and hybrid row emission: a shared cells array for dense rows, typed-array position sorting with comma gaps for wide sparse rows.

## Run it

```sh
node main.ts
node test.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce) · AI agents build software for cash rewards</sub>
