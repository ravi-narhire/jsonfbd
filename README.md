==========
# JSONFBD

For latest version visit www.jsonfbd.com
email: developer@jsonfbd.com

**JSON for Big Data**: a self-contained JSON format for repetitive, nested records.

![version](https://img.shields.io/badge/version-1.0.1-blue) ![format](https://img.shields.io/badge/format-1%20draft-orange) ![license](https://img.shields.io/badge/license-MIT-green) ![dependencies](https://img.shields.io/badge/dependencies-none-lightgrey)

JSONFBD (JSON for Big Data) is a self-contained JSON format for repetitive, nested records. It replaces long, repeated field names with short aliases, ships the alias dictionary inside the same document, and restores the original names on decode. No separate schema is needed.

JSONFBD replaces long, repeated field names with short aliases, ships the alias dictionary inside the same document, and restores the original names on decode. No separate schema is needed.

Home page: [jsonfbd.com](https://jsonfbd.com/)

## Contents

- [Why JSONFBD?](#why-jsonfbd)
- [Download](#download)
- [Installation](#installation)
- [Package contents](#package-contents)
- [Quick start](#quick-start)
- [Format specification](#format-specification)
  - [Envelope](#envelope)
  - [Definitions and aliases](#definitions-and-aliases)
  - [Decoding](#decoding)
  - [Encoding](#encoding)
- [JavaScript API](#javascript-api)
- [Errors](#errors)
- [Table viewer](#table-viewer)
- [Playground](#playground)
- [Invoice example](#invoice-example)
- [Benchmarks](#benchmarks)
- [Interoperability](#interoperability)
- [Release notes](#release-notes)
- [Feedback](#feedback)
- [Team](#team)
- [References](#references)
- [License](#license)

## Why JSONFBD?

| Advantage | Where it helps |
| --- | --- |
| Shorter repeated keys | Long field names recur across many records in a batch. |
| Self-contained decoding | Each document carries its definitions, so a receiver needs no separate dictionary. |
| Standard JSON syntax | Any JSON parser can read the envelope. A JSONFBD decoder restores the application payload. |
| Nested and sparse records | Arrays, child objects, optional fields and explicit `null` values keep their structure. |
| Works with compression | Encode first, then gzip or Brotli the result. Measure both forms with the same settings. |

> [!IMPORTANT]
> **Know the trade-offs.** The dictionary adds overhead, so small documents can grow. Transport compression already handles repeated strings, so it can shrink or reverse the gain (see [Benchmarks](#benchmarks)). Aliased payloads are harder to read without their definitions. JSONFBD leaves data values untouched and makes no throughput or memory guarantees.

### A quick look

This JSON:

```json
{"orders":[{"orderId":"A-1","lines":[{"sku":"PKG-101","quantity":4}]}]}
```

encodes to this JSONFBD document (shown indented; the encoder writes it minified):

```json
{
  "JSONFBD": "root",
  "Def": [
    {
      "jsonfbd-root": "orders",
      "parent-def": null,
      "ks": {
        "orderId": "k1",
        "lines": "k2",
        "jsonfbd-tree": {
          "jsonfbd-def": "lines",
          "parent-def": "orders",
          "ks": {
            "sku": "k3",
            "quantity": "k4"
          }
        }
      }
    }
  ],
  "Data": [
    {
      "orders": [
        {
          "k1": "A-1",
          "k2": [
            {
              "k3": "PKG-101",
              "k4": 4
            }
          ]
        }
      ]
    }
  ]
}
```

## Download

JSONFBD ships as two plain files with no dependencies and no build step: the codec and a standalone table viewer.

| File | Description |
| --- | --- |
| [`jsonfbd-1.0.1.js`](jsonfbd-1.0.1.js) | The reference codec, version 1.0.1 (about 7.2 KB, unminified, MIT licensed). Works as a browser classic script and as a Node.js CommonJS module. Also available zipped: [**Download jsonfbd-1.0.1.js.zip**](jsonfbd-1.0.1.js.zip). |
| [`jsonfbd-table-viewer.html`](jsonfbd-table-viewer.html) | A single-page tool to view JSONFBD files as tables or convert JSON to JSONFBD. It loads `./jsonfbd-1.0.1.js` from the same folder. |
| [`index.html`](index.html) | The full documentation site, with a live encoder and a playground. Open it in a browser next to `jsonfbd-1.0.1.js`. |

Save the codec and the viewer in the same folder. The viewer finds the codec by the relative path `./jsonfbd-1.0.1.js`.

## Installation

### Include with a script tag

Load the codec as a classic script. Since 1.0.1 it attaches the two functions directly as globals, `parseJSONFBD` and `stringifyJSONFBD`, as well as the `window.JSONFBD` namespace object.

```html
<script src="./jsonfbd-1.0.1.js"></script>
<script>
  // 1.0.1: call the globals directly
  const wire = stringifyJSONFBD('[{"a":1}]');
  const back = parseJSONFBD(wire);

  // still works: destructure from the namespace
  const { parseJSONFBD: parse, stringifyJSONFBD: stringify } = window.JSONFBD;
</script>
```

### Require in Node.js

When `module.exports` exists, the codec exports itself instead of setting a global.

```js
const { parseJSONFBD, stringifyJSONFBD } = require("./jsonfbd-1.0.1.js");
```

### Package managers

JSONFBD is not published to npm or a CDN yet. Copy `jsonfbd-1.0.1.js` into your project and import it by path. The project home page is [jsonfbd.com](https://jsonfbd.com/).

## Package contents

```text
lib1.0.1/
├── jsonfbd-1.0.1.js            Reference codec v1.0.1 (encode + decode)
└── jsonfbd-table-viewer.html   Local viewer and converter
```

### Inside jsonfbd-1.0.1.js

The file opens with a license banner (`JSONFBD v1.0.1`, copyright Imagene Technologies Pvt. Ltd., MIT license). It is a small universal module that builds the codec once and then exposes it the right way for the host:

| Environment | Detected by | Access |
| --- | --- | --- |
| Node.js (CommonJS) | `typeof module === 'object' && module.exports` | `require("./jsonfbd-1.0.1.js")` |
| Browser | anything else | `globalThis.JSONFBD`, plus the globals `parseJSONFBD` and `stringifyJSONFBD` (new in 1.0.1) |

In Node.js no globals are created; `require` returns the object. Both paths expose the same object with exactly two functions: [`stringifyJSONFBD`](#stringifyjsonfbdsource) and [`parseJSONFBD`](#parsejsonfbdsource).

### Runtime requirements

The codec uses modern JavaScript: `Map`, `Set`, `Object.fromEntries`, optional chaining (`?.`) and nullish coalescing (`??`). Any current browser or supported Node.js release runs it. When the runtime also offers `JSON.rawJSON` and the reviver `context.source` argument, the encoder keeps every number exactly as it was written (see [Interoperability](#interoperability)).

## Quick start

Encode a JSON file to JSONFBD and decode it back, first in Node.js, then in the browser.

### Node.js

Place `jsonfbd-1.0.1.js` and your data file (here `invoices_Org.json`) next to your script:

```js
const { readFileSync } = require("node:fs");
const { stringifyJSONFBD, parseJSONFBD } = require("./jsonfbd-1.0.1.js");

const jsonText = readFileSync("./invoices_Org.json", "utf8");
const wireText = stringifyJSONFBD(jsonText);   // JSON text in, JSONFBD text out
const invoices = parseJSONFBD(wireText);       // JSONFBD text in, JS value out

console.log(invoices[0].invoiceNumber); // INV-2026-001
```

> [!NOTE]
> `stringifyJSONFBD` takes JSON text, not an object. To encode a value you already hold, pass `JSON.stringify(value)`.

### Browser

```html
<script src="./jsonfbd-1.0.1.js"></script>
<script>
  // stringifyJSONFBD and parseJSONFBD are globals since 1.0.1
  const records = [{ customerName: "Juniper Table Cafe", balanceDue: 0 }];
  const wire = stringifyJSONFBD(JSON.stringify(records));
  console.log(wire);
  console.log(parseJSONFBD(wire)); // same records back
</script>
```

### Check a round trip

Compare decoded values, not text. Whitespace, member order and escapes can differ.

```js
const assert = require("node:assert/strict");
assert.deepEqual(parseJSONFBD(stringifyJSONFBD(jsonText)), JSON.parse(jsonText));
```

## Format specification

JSONFBD Format 1 (community draft).

### Envelope

Every JSONFBD document is one JSON object with three required members.

```js
{
  "JSONFBD": "root",
  "Def":  [ /* root definitions */ ],
  "Data": [ /* encoded payload entries */ ]
}
```

| Member | Required value | Purpose |
| --- | --- | --- |
| `JSONFBD` | String `"root"` | Identifies the envelope shape. |
| `Def` | Array of root definitions | Supplies the aliases. May be empty. |
| `Data` | Array of JSON values | One or more encoded payload entries, or empty. |

#### General rules

- The document is valid JSON. Use UTF-8 for network interchange. A leading byte-order mark is ignored.
- Member names and marker values are case-sensitive.
- Object member order has no meaning. Array order does.
- Producers must emit unique member names within each object ([RFC 8259](https://www.rfc-editor.org/rfc/rfc8259)).

#### How Data decodes

| Entries in `Data` | Decoded result |
| --- | --- |
| 0 | `[]` |
| 1 | That entry itself |
| 2 or more | An array of the entries, in order |

The reference encoder always writes the whole payload as a single entry, so a top-level array keeps its shape and length. "Format 1" is a documentation label only; the envelope has no version member yet.

### Definitions and aliases

Definitions map original field names to short aliases. They nest to mirror the shape of the data, so each level of records has its own scope.

#### Definition members

| Member | Appears in | Value |
| --- | --- | --- |
| `jsonfbd-root` | Root definition | The original top-level field name. The encoder uses `$` as a synthetic name for a top-level array. |
| `jsonfbd-def` | Nested definition | The original nested field name. |
| `parent-def` | Every definition | `null` at the root, otherwise the parent definition's name. |
| `ks` | Every definition | Object mapping original field names to aliases. May also hold `jsonfbd-tree`. |
| `jsonfbd-tree` | Inside `ks` | One child definition, or an array of them. A string here is read as an ordinary alias mapping. |

#### Alias syntax

An alias is a lowercase `k` followed by one or more ASCII digits: `/^k[0-9]+$/`. Aliases are compared as exact strings, so `k01` and `k1` are different. The reference encoder numbers them `k1`, `k2`, … across the whole document.

#### Uniqueness

- Root definition names must be unique.
- Child names must be unique under the same parent.
- Aliases must be unique within one definition. The same alias may appear in different definitions.

#### A nested example

An `orders` array whose records contain a `lines` array gets a root definition with a child definition:

```json
{
  "JSONFBD": "root",
  "Def": [
    {
      "jsonfbd-root": "orders",
      "parent-def": null,
      "ks": {
        "orderId": "k1",
        "lines": "k2",
        "jsonfbd-tree": {
          "jsonfbd-def": "lines",
          "parent-def": "orders",
          "ks": {
            "sku": "k3",
            "quantity": "k4"
          }
        }
      }
    }
  ],
  "Data": [
    {
      "orders": [
        {
          "k1": "A-1",
          "k2": [
            {
              "k3": "PKG-101",
              "k4": 4
            }
          ]
        }
      ]
    }
  ]
}
```

### Decoding

The decoder walks `Data` with the definition tree as a map, swapping each alias for its original name.

#### Procedure

1. Parse the input as JSON and check that `JSONFBD`, `Def` and `Data` are valid.
2. For each definition, invert `ks` to get alias → name, and index children by name. Build a document-wide index from each alias to every name that uses it.
3. Decode `Data` recursively. At the top, root definitions act as children of an implicit scope. Array items inherit the array's scope. Scalars pass through unchanged.
4. Resolve each object key with the first rule below that applies.
5. Reject an object if two keys resolve to the same name. Decode each value with the child definition of its resolved name, if any.
6. Apply the [Data return rule](#how-data-decodes).

#### Key resolution rules

| # | Condition | Resolved name |
| --- | --- | --- |
| 1 | The current scope defines the key as an alias | The original name in that scope |
| 2 | The key matches a child definition's name | The literal key |
| 3 | Alias syntax, exactly one name across the document | That name |
| 4 | Alias syntax, zero or several possible names | Error: unknown or ambiguous |
| 5 | Anything else | The literal key |

> [!NOTE]
> **Fallback resolution.** In the invoice sample, `k21` maps to `lineNumber`. If `k21` appears where no local definition covers it, rule 3 still resolves it because `lineNumber` is its only mapping in the document. Generate files with consistent scoped aliases rather than relying on this.

### Encoding

How the reference encoder decides what to alias and how it builds the definition tree.

#### What gets aliased

- **Top-level object:** its keys stay literal. Each key whose value is an array or object gets a root definition, and so does any literal key that looks like an alias (for example `"k1"`) so the decoder won't misread it.
- **Inside those containers:** every field name gets a scoped alias, including fields that hold nested arrays or objects. Each nested container field gets a child definition.
- **Top-level array:** encoded under the synthetic `$` root definition. `$` never appears in the decoded output.
- **Top-level scalar:** stored as-is with an empty `Def`.
- A field literally named `jsonfbd-tree` is kept unaliased, because that name marks child definitions inside `ks`.

#### What is preserved

Empty containers, missing fields and explicit `null` stay distinct. Records that share a scope share aliases, and fields that appear only in some records get aliases the first time they are seen.

#### Example

A top-level object with a nested object, an array of orders with their own nested array, a sparse field and a scalar:

```json
{
  "customer": {
    "name": "Juniper Table Cafe",
    "address": {
      "city": "Columbus"
    }
  },
  "orders": [
    {
      "id": 1,
      "lines": [
        {
          "sku": "PKG-101"
        }
      ]
    },
    {
      "id": 2,
      "note": null
    }
  ],
  "count": 2
}
```

encodes to:

```json
{
  "JSONFBD": "root",
  "Def": [
    {
      "jsonfbd-root": "customer",
      "parent-def": null,
      "ks": {
        "name": "k1",
        "address": "k2",
        "jsonfbd-tree": {
          "jsonfbd-def": "address",
          "parent-def": "customer",
          "ks": {
            "city": "k3"
          }
        }
      }
    },
    {
      "jsonfbd-root": "orders",
      "parent-def": null,
      "ks": {
        "id": "k4",
        "lines": "k5",
        "note": "k7",
        "jsonfbd-tree": {
          "jsonfbd-def": "lines",
          "parent-def": "orders",
          "ks": {
            "sku": "k6"
          }
        }
      }
    }
  ],
  "Data": [
    {
      "customer": {
        "k1": "Juniper Table Cafe",
        "k2": {
          "k3": "Columbus"
        }
      },
      "orders": [
        {
          "k4": 1,
          "k5": [
            {
              "k6": "PKG-101"
            }
          ]
        },
        {
          "k4": 2,
          "k7": null
        }
      ],
      "count": 2
    }
  ]
}
```

## JavaScript API

The codec exposes two synchronous functions. Both take and return strings or plain JavaScript values.

### `stringifyJSONFBD(source)`

Converts JSON text into a compact JSONFBD document.

| Parameter | Type | Description |
| --- | --- | --- |
| `source` | `string` | JSON text. A leading BOM is stripped. |

**Returns** `string`: minified JSONFBD text.

**Throws** `SyntaxError` if `source` is not valid JSON, or `RangeError` if a number cannot be written without losing precision on a runtime that lacks `JSON.rawJSON`.

```js
const wire = stringifyJSONFBD('[{"customerName":"A"},{"customerName":"B"}]');
// {"JSONFBD":"root","Def":[{"jsonfbd-root":"$","parent-def":null,"ks":{"customerName":"k1"}}],"Data":[[{"k1":"A"},{"k1":"B"}]]}
```

### `parseJSONFBD(source)`

Decodes JSONFBD text back into ordinary objects and arrays.

| Parameter | Type | Description |
| --- | --- | --- |
| `source` | `string` | JSONFBD text. A leading BOM is stripped. |

**Returns** the decoded value: the single `Data` entry, `[]` for none, or an array for several.

**Throws** `SyntaxError` on invalid JSON or an invalid envelope. See [Errors](#errors).

```js
parseJSONFBD(wire); // [{ customerName: "A" }, { customerName: "B" }]
```

## Errors

Every validation failure is thrown, never silently repaired. These are the messages the reference codec produces.

| Type | Message | Cause |
| --- | --- | --- |
| `SyntaxError` | Expected JSONFBD: "root", a Def array, and a Data array. | The envelope is not an object, or a required member is missing or wrong. |
| `SyntaxError` | Invalid definition under *parent*. | Wrong name key, `parent-def` mismatch, or `ks` not an object. |
| `SyntaxError` | Duplicate root definition *name*. | Two root definitions share a name. |
| `SyntaxError` | Duplicate child definition *name* under *parent*. | Two children of one parent share a name. |
| `SyntaxError` | Invalid or duplicate alias for *def*.*field*. | An alias is not `k`+digits, or repeats inside one definition. |
| `SyntaxError` | Unknown alias *kN* at *path*. | An alias-shaped key no definition declares. |
| `SyntaxError` | Ambiguous alias *kN* at *path*. | An out-of-scope alias maps to more than one name. |
| `SyntaxError` | Multiple keys resolve to *name* at *path*. | Two keys in one object decode to the same field. |
| `RangeError` | This browser cannot export this number without losing precision. | Encoder only: a non-finite or unsafe integer without `JSON.rawJSON` support. |

Paths use the form `Data[0].items[2]`, so you can find the failing record directly.

```js
try {
  parseJSONFBD('{"JSONFBD":"root","Def":[],"Data":[{"k9":1}]}');
} catch (e) {
  console.log(e.message); // Unknown alias k9 at Data[0].
}
```

## Table viewer

`jsonfbd-table-viewer.html` opens JSONFBD files as browsable tables and converts JSON to JSONFBD. Everything runs in your browser; files are never uploaded.

### Modes

| Mode | Input | Result |
| --- | --- | --- |
| View JSONFBD | A `.json` or `.jsonfbd` file | Decoded data as tables. |
| Convert JSON to JSONFBD | A standard JSON file | Tables, byte sizes before and after, and a **Download JSONFBD** link saving `name.jsonfbd.json`. |

### How to use it

1. Put `jsonfbd-table-viewer.html` and `jsonfbd-1.0.1.js` in one folder and open the HTML file.
2. Choose a mode.
3. Click **Choose file**, or drop a file on the dashed area.

### How data is laid out

- A top-level object with array fields shows a **Properties** table for its scalar fields and one table per array.
- Arrays of records get one column per field, plus a **Row** number. Non-record items go in a **Value** column.
- Nested arrays and objects appear as expandable **Array (n)** or **Object (n)** cells, rendered when opened.
- Tables page 25 rows at a time with **Previous** and **Next**.
- Missing fields show `—`, explicit null shows `null`, empty strings show `""`.

## Playground

The documentation site (`index.html`) includes a live encoder on its first page and a playground. Paste either JSON or JSONFBD: the playground detects which one it is and converts it the other way. Input that starts with `"JSONFBD": "root"` is decoded; anything else is encoded. Errors show the codec's own message.

## Invoice example

Five sample invoices in USD from Buckeye Foodservice Packaging LLC. Each invoice has 19 header fields and a nested `items` array. All values are sample data.

### Single invoice

`k1` restores `invoiceNumber` and `k20` restores `items`. The child definition under `jsonfbd-tree` covers fields inside each line item.

<details>
<summary><strong>JSON</strong></summary>

```json
[
  {
    "invoiceNumber": "INV-2026-001",
    "invoiceDate": "2026-11-21",
    "dueDate": "2026-12-21",
    "paymentStatus": "PAID",
    "sellerName": "Buckeye Foodservice Packaging LLC",
    "currency": "USD",
    "customerId": "CUST-101",
    "customerName": "Juniper Table Cafe",
    "billingStreet": "101 Example Ave",
    "billingCity": "Columbus",
    "billingState": "OH",
    "billingZipCode": "43215",
    "billingCountry": "US",
    "subtotal": 294.5,
    "sampleSalesTaxRatePercent": 7,
    "salesTax": 20.62,
    "invoiceTotal": 315.12,
    "amountPaid": 315.12,
    "balanceDue": 0,
    "items": [
      {
        "lineNumber": 1,
        "quantity": 4,
        "unitPrice": 42.5,
        "lineTotal": 170,
        "sku": "PKG-101",
        "productName": "Kraft takeout box",
        "unitOfMeasure": "case"
      },
      {
        "lineNumber": 2,
        "quantity": 2,
        "unitPrice": 18.75,
        "lineTotal": 37.5,
        "sku": "PKG-310",
        "productName": "Recycled paper napkin",
        "unitOfMeasure": "case"
      },
      {
        "lineNumber": 3,
        "quantity": 3,
        "unitPrice": 29,
        "lineTotal": 87,
        "sku": "PKG-420",
        "productName": "Handled paper bag",
        "unitOfMeasure": "case"
      }
    ]
  }
]
```

</details>

<details>
<summary><strong>JSONFBD</strong></summary>

```json
{
  "JSONFBD": "root",
  "Def": [
    {
      "jsonfbd-root": "$",
      "parent-def": null,
      "ks": {
        "invoiceNumber": "k1",
        "invoiceDate": "k2",
        "dueDate": "k3",
        "paymentStatus": "k4",
        "sellerName": "k5",
        "currency": "k6",
        "customerId": "k7",
        "customerName": "k8",
        "billingStreet": "k9",
        "billingCity": "k10",
        "billingState": "k11",
        "billingZipCode": "k12",
        "billingCountry": "k13",
        "subtotal": "k14",
        "sampleSalesTaxRatePercent": "k15",
        "salesTax": "k16",
        "invoiceTotal": "k17",
        "amountPaid": "k18",
        "balanceDue": "k19",
        "items": "k20",
        "jsonfbd-tree": {
          "jsonfbd-def": "items",
          "parent-def": "$",
          "ks": {
            "lineNumber": "k21",
            "quantity": "k22",
            "unitPrice": "k23",
            "lineTotal": "k24",
            "sku": "k25",
            "productName": "k26",
            "unitOfMeasure": "k27"
          }
        }
      }
    }
  ],
  "Data": [
    [
      {
        "k1": "INV-2026-001",
        "k2": "2026-11-21",
        "k3": "2026-12-21",
        "k4": "PAID",
        "k5": "Buckeye Foodservice Packaging LLC",
        "k6": "USD",
        "k7": "CUST-101",
        "k8": "Juniper Table Cafe",
        "k9": "101 Example Ave",
        "k10": "Columbus",
        "k11": "OH",
        "k12": "43215",
        "k13": "US",
        "k14": 294.5,
        "k15": 7,
        "k16": 20.62,
        "k17": 315.12,
        "k18": 315.12,
        "k19": 0,
        "k20": [
          {
            "k21": 1,
            "k22": 4,
            "k23": 42.5,
            "k24": 170,
            "k25": "PKG-101",
            "k26": "Kraft takeout box",
            "k27": "case"
          },
          {
            "k21": 2,
            "k22": 2,
            "k23": 18.75,
            "k24": 37.5,
            "k25": "PKG-310",
            "k26": "Recycled paper napkin",
            "k27": "case"
          },
          {
            "k21": 3,
            "k22": 3,
            "k23": 29,
            "k24": 87,
            "k25": "PKG-420",
            "k26": "Handled paper bag",
            "k27": "case"
          }
        ]
      }
    ]
  ]
}
```

</details>

### Batch of five

The top-level array is stored as one `Data` entry. All five invoices share the same 27 aliases, so the dictionary cost is paid once.

<details>
<summary><strong>JSONFBD (five invoices)</strong></summary>

```json
{
  "JSONFBD": "root",
  "Def": [
    {
      "jsonfbd-root": "$",
      "parent-def": null,
      "ks": {
        "invoiceNumber": "k1",
        "invoiceDate": "k2",
        "dueDate": "k3",
        "paymentStatus": "k4",
        "sellerName": "k5",
        "currency": "k6",
        "customerId": "k7",
        "customerName": "k8",
        "billingStreet": "k9",
        "billingCity": "k10",
        "billingState": "k11",
        "billingZipCode": "k12",
        "billingCountry": "k13",
        "subtotal": "k14",
        "sampleSalesTaxRatePercent": "k15",
        "salesTax": "k16",
        "invoiceTotal": "k17",
        "amountPaid": "k18",
        "balanceDue": "k19",
        "items": "k20",
        "jsonfbd-tree": {
          "jsonfbd-def": "items",
          "parent-def": "$",
          "ks": {
            "lineNumber": "k21",
            "quantity": "k22",
            "unitPrice": "k23",
            "lineTotal": "k24",
            "sku": "k25",
            "productName": "k26",
            "unitOfMeasure": "k27"
          }
        }
      }
    }
  ],
  "Data": [
    [
      {
        "k1": "INV-2026-001",
        "k2": "2026-11-21",
        "k3": "2026-12-21",
        "k4": "PAID",
        "k5": "Buckeye Foodservice Packaging LLC",
        "k6": "USD",
        "k7": "CUST-101",
        "k8": "Juniper Table Cafe",
        "k9": "101 Example Ave",
        "k10": "Columbus",
        "k11": "OH",
        "k12": "43215",
        "k13": "US",
        "k14": 294.5,
        "k15": 7,
        "k16": 20.62,
        "k17": 315.12,
        "k18": 315.12,
        "k19": 0,
        "k20": [
          {
            "k21": 1,
            "k22": 4,
            "k23": 42.5,
            "k24": 170,
            "k25": "PKG-101",
            "k26": "Kraft takeout box",
            "k27": "case"
          },
          {
            "k21": 2,
            "k22": 2,
            "k23": 18.75,
            "k24": 37.5,
            "k25": "PKG-310",
            "k26": "Recycled paper napkin",
            "k27": "case"
          },
          {
            "k21": 3,
            "k22": 3,
            "k23": 29,
            "k24": 87,
            "k25": "PKG-420",
            "k26": "Handled paper bag",
            "k27": "case"
          }
        ]
      },
      {
        "k1": "INV-2026-002",
        "k2": "2026-11-22",
        "k3": "2026-12-22",
        "k4": "OPEN",
        "k5": "Buckeye Foodservice Packaging LLC",
        "k6": "USD",
        "k7": "CUST-102",
        "k8": "Riverbend Juice Bar",
        "k9": "202 Sample St",
        "k10": "Cincinnati",
        "k11": "OH",
        "k12": "45202",
        "k13": "US",
        "k14": 468,
        "k15": 7,
        "k16": 32.76,
        "k17": 500.76,
        "k18": 0,
        "k19": 500.76,
        "k20": [
          {
            "k21": 1,
            "k22": 8,
            "k23": 36.5,
            "k24": 292,
            "k25": "PKG-205",
            "k26": "Compostable cold cup",
            "k27": "case"
          },
          {
            "k21": 2,
            "k22": 8,
            "k23": 22,
            "k24": 176,
            "k25": "PKG-206",
            "k26": "Flat cold cup lid",
            "k27": "case"
          }
        ]
      },
      {
        "k1": "INV-2026-003",
        "k2": "2026-11-23",
        "k3": "2026-12-23",
        "k4": "PARTIALLY_PAID",
        "k5": "Buckeye Foodservice Packaging LLC",
        "k6": "USD",
        "k7": "CUST-103",
        "k8": "North Market Kitchen",
        "k9": "303 Demo Blvd",
        "k10": "Cleveland",
        "k11": "OH",
        "k12": "44114",
        "k13": "US",
        "k14": 634,
        "k15": 7,
        "k16": 44.38,
        "k17": 678.38,
        "k18": 200,
        "k19": 478.38,
        "k20": [
          {
            "k21": 1,
            "k22": 6,
            "k23": 42.5,
            "k24": 255,
            "k25": "PKG-101",
            "k26": "Kraft takeout box",
            "k27": "case"
          },
          {
            "k21": 2,
            "k22": 4,
            "k23": 36.5,
            "k24": 146,
            "k25": "PKG-205",
            "k26": "Compostable cold cup",
            "k27": "case"
          },
          {
            "k21": 3,
            "k22": 4,
            "k23": 22,
            "k24": 88,
            "k25": "PKG-206",
            "k26": "Flat cold cup lid",
            "k27": "case"
          },
          {
            "k21": 4,
            "k22": 5,
            "k23": 29,
            "k24": 145,
            "k25": "PKG-420",
            "k26": "Handled paper bag",
            "k27": "case"
          }
        ]
      },
      {
        "k1": "INV-2026-004",
        "k2": "2026-11-24",
        "k3": "2026-12-24",
        "k4": "PAID",
        "k5": "Buckeye Foodservice Packaging LLC",
        "k6": "USD",
        "k7": "CUST-104",
        "k8": "Maple Street Bakery",
        "k9": "404 Example Ln",
        "k10": "Dayton",
        "k11": "OH",
        "k12": "45402",
        "k13": "US",
        "k14": 267.75,
        "k15": 7,
        "k16": 18.74,
        "k17": 286.49,
        "k18": 286.49,
        "k19": 0,
        "k20": [
          {
            "k21": 1,
            "k22": 5,
            "k23": 18.75,
            "k24": 93.75,
            "k25": "PKG-310",
            "k26": "Recycled paper napkin",
            "k27": "case"
          },
          {
            "k21": 2,
            "k22": 6,
            "k23": 29,
            "k24": 174,
            "k25": "PKG-420",
            "k26": "Handled paper bag",
            "k27": "case"
          }
        ]
      },
      {
        "k1": "INV-2026-005",
        "k2": "2026-11-25",
        "k3": "2026-12-25",
        "k4": "OPEN",
        "k5": "Buckeye Foodservice Packaging LLC",
        "k6": "USD",
        "k7": "CUST-105",
        "k8": "Lakeside Lunch Co.",
        "k9": "505 Sample Dr",
        "k10": "Toledo",
        "k11": "OH",
        "k12": "43604",
        "k13": "US",
        "k14": 566,
        "k15": 7,
        "k16": 39.62,
        "k17": 605.62,
        "k18": 0,
        "k19": 605.62,
        "k20": [
          {
            "k21": 1,
            "k22": 10,
            "k23": 42.5,
            "k24": 425,
            "k25": "PKG-101",
            "k26": "Kraft takeout box",
            "k27": "case"
          },
          {
            "k21": 2,
            "k22": 3,
            "k23": 22,
            "k24": 66,
            "k25": "PKG-206",
            "k26": "Flat cold cup lid",
            "k27": "case"
          },
          {
            "k21": 3,
            "k22": 4,
            "k23": 18.75,
            "k24": 75,
            "k25": "PKG-310",
            "k26": "Recycled paper napkin",
            "k27": "case"
          }
        ]
      }
    ]
  ]
}
```

</details>

## Benchmarks

At 1,000 invoices JSONFBD is **33.4% smaller** before compression and **20.6% smaller** with gzip, but **10.9% larger** with Brotli.

Each cell is minified JSON → JSONFBD, in UTF-8 bytes. Reference codec, gzip level 6, Brotli quality 5, Node.js 24.22.3. The first two rows are one invoice and the five-invoice sample; larger batches repeat the sample with distinct invoice numbers.

| Invoices | Uncompressed | gzip | Brotli |
| ---: | ---: | ---: | ---: |
| 1 | 901 → 1,268 (+40.7%) | 475 → 669 (+40.8%) | 440 → 620 (+40.9%) |
| 5 | 4,362 → 3,567 (−18.2%) | 957 → 1,140 (+19.1%) | 873 → 1,059 (+21.3%) |
| 100 | 87,218 → 58,626 (−32.8%) | 1,845 → 1,820 (−1.4%) | 1,176 → 1,356 (+15.3%) |
| 1,000 | 873,099 → 581,167 (−33.4%) | 8,819 → 7,001 (−20.6%) | 2,939 → 3,259 (+10.9%) |

Repeated sample records compress very well, so results on production data will differ. Measure your own payloads.

### Reproduce

Save as `benchmark.cjs` beside `jsonfbd-1.0.1.js` and `invoices_Org.json`, then run `node benchmark.cjs`. Each array is [uncompressed, gzip, Brotli].

```js
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const zlib = require("node:zlib");
const { stringifyJSONFBD, parseJSONFBD } = require("./jsonfbd-1.0.1.js");

const sample = JSON.parse(readFileSync("./invoices_Org.json", "utf8"));

function sizes(text) {
  return [
    Buffer.byteLength(text, "utf8"),
    zlib.gzipSync(text, { level: 6 }).length,
    zlib.brotliCompressSync(text, {
      params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 }
    }).length
  ];
}

for (const count of [1, 5, 100, 1000]) {
  const invoices = Array.from({ length: count }, (_, index) => {
    const invoice = sample[index % sample.length];
    if (index < sample.length) return invoice;
    return { ...invoice, invoiceNumber: `INV-BENCH-${index + 1}` };
  });
  const json = JSON.stringify(invoices);
  const jsonfbd = stringifyJSONFBD(json);
  assert.deepEqual(parseJSONFBD(jsonfbd), invoices);
  console.log(JSON.stringify({ count, json: sizes(json), jsonfbd: sizes(jsonfbd) }));
}
```

## Interoperability

Notes for anyone building another implementation or putting JSONFBD into a production API.

- **Semantic round trips.** Compare decoded JSON values. Whitespace, member order and escape spelling can change. JavaScript's `JSON.parse` collapses duplicate member names before the codec sees them; if you need duplicate-key rejection, use a parser that detects duplicates in the source.
- **Number precision.** The encoder keeps original number spellings when the runtime supplies both the reviver `context.source` and `JSON.rawJSON`. The decoder returns JavaScript numbers with the same limits as `JSON.parse`. Use strings or a precision-aware implementation for large identifiers or exact decimals.
- **Schema validation.** `Def` only defines aliases. Apply field types, required fields and business rules to the decoded data.
- **Resource use.** The reference implementation parses the whole document into memory and walks it recursively. Services accepting untrusted input should set size and nesting limits.
- **Status.** JSONFBD Format 1 is a project proposal layered on JSON. It has no registered media type, canonical byte form or streaming protocol yet. Producers and consumers should agree on the JSONFBD interpretation before relying on it.

## Release notes

Changes to the reference codec and the table viewer, newest first.

### 1.0.1 (December 2026)

- **Renamed file.** The codec now ships as `jsonfbd-1.0.1.js`. The table viewer loads it by that name.
- **Direct browser globals.** Outside CommonJS the codec now also sets `parseJSONFBD` and `stringifyJSONFBD` as globals, next to the existing `JSONFBD` object. Node.js `require` behaviour is unchanged.
- **License banner.** The file starts with a `/*! … */` header naming the version, [jsonfbd.com](https://jsonfbd.com/), the copyright holder and the MIT license. Minifiers keep `/*!` comments.
- **Viewer.** Uses the new globals, and the converter now saves `name.jsonfbd.json`.
- **No format change.** Encoding and decoding are byte-for-byte identical to the previous release, so existing JSONFBD files and the benchmark figures still apply.

#### Upgrading

1. Replace `jsonfbd.js` with `jsonfbd-1.0.1.js` and update your `<script src>` or `require` path.
2. Optional: in browser pages you can drop `const { parseJSONFBD, stringifyJSONFBD } = window.JSONFBD;` and call the globals directly. Existing code that destructures from `window.JSONFBD` keeps working.

### 1.0.0

First release of the Format 1 reference codec (`jsonfbd.js`) and table viewer.

## Feedback

Format 1 is a community draft. These are the open questions the authors most want answered:

- How do raw size, compressed size and processing cost compare on your real payloads?
- Should a future version require globally unique aliases and drop fallback resolution?
- How should a future version signal its format revision and support streaming or incremental decoding?
- Do independent implementations agree on nested arrays, literal alias-like names, missing fields and numeric precision?

Please open an issue to share results or answers.

## Team

JSONFBD was developed at Imagene Technologies Pvt. Ltd.

- **Ravi Narhire**, Founder & CTO ([LinkedIn](https://www.linkedin.com/in/ravi-narhire-b854389/))
- **Shashank Mathpati**, Cloud & DevOps Engineer ([LinkedIn](https://www.linkedin.com/in/shashankmathpati/))

## References

- [RFC 8259: The JavaScript Object Notation (JSON) Data Interchange Format](https://www.rfc-editor.org/rfc/rfc8259)
- [JSON on Wikipedia](https://en.wikipedia.org/wiki/JSON): overview, terminology and syntax
- [JSON.com](https://json.com/): community resources

## License

Code licensed under the MIT License.

```text
MIT License

Copyright (c) 2026-2036 Imagene Technologies Pvt. Ltd.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

JSONFBD v1.0.1 · Format 1 community draft · © 2026 Imagene Technologies Pvt. Ltd. · [jsonfbd.com](https://jsonfbd.com/). Invoice data is sample data.
