# Contributing to JSONFBD

Thank you for your interest in JSONFBD (JSON for Big Data). This page explains how to report problems, suggest changes and send code or documentation.

JSONFBD Format 1 is a **community draft**, so feedback from real payloads and independent implementations is as valuable as code.

## Ways to contribute

| You want to… | Do this |
| --- | --- |
| Report a bug in the codec or table viewer | Open an issue (see [Reporting bugs](#reporting-bugs)) |
| Share benchmark results from your own data | Open an issue labelled `benchmark` |
| Answer one of the open format questions | Open an issue labelled `format` |
| Fix a bug or improve the docs | Open a pull request (see [Pull requests](#pull-requests)) |
| Propose a change to the format itself | Open an issue first and discuss before writing code |
| Ask something privately | Email developer@jsonfbd.com |

## Open questions we want answered

These come from the Feedback section of the README:

1. How do raw size, compressed size and processing cost compare on your real payloads?
2. Should a future version require globally unique aliases and drop fallback resolution?
3. How should a future version signal its format revision and support streaming or incremental decoding?
4. Do independent implementations agree on nested arrays, literal alias-like names, missing fields and numeric precision?

## Project layout

| File | Purpose |
| --- | --- |
| `jsonfbd-1.0.1.js` | Reference codec: `stringifyJSONFBD` and `parseJSONFBD`. No dependencies, no build step. |
| `jsonfbd-1.0.1.js.zip` | Zipped copy of the codec for download. Rebuild it whenever the codec changes. |
| `jsonfbd-table-viewer.html` | Standalone viewer and JSON → JSONFBD converter. Loads `./jsonfbd-1.0.1.js`. |
| `README.md` | Documentation and the Format 1 specification. |
| `LICENSE` | MIT License. |

## Development setup

There is nothing to install. You need:

- A current browser, for the table viewer.
- A supported Node.js release, for running the codec from scripts.

Clone the repository and work directly on the files:

```bash
git clone https://github.com/ravi-narhire/jsonfbd.git
cd jsonfbd
```

To try the viewer, open `jsonfbd-table-viewer.html` in a browser. It must sit in the same folder as `jsonfbd-1.0.1.js`.

## Testing your change

Every codec change must keep round trips exact. Compare decoded **values**, not text:

```js
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { stringifyJSONFBD, parseJSONFBD } = require("./jsonfbd-1.0.1.js");

const jsonText = readFileSync("./your-sample.json", "utf8");
assert.deepEqual(parseJSONFBD(stringifyJSONFBD(jsonText)), JSON.parse(jsonText));
console.log("Round trip OK");
```

Before opening a pull request, check at least these cases:

- A top-level object, a top-level array and a top-level scalar.
- Nested arrays and nested objects several levels deep.
- Sparse records (fields present in only some records), empty arrays and objects, and explicit `null`.
- Literal field names that look like aliases, such as `"k1"`, and a field named `jsonfbd-tree`.
- Large integers and long decimals (number precision).
- Invalid input: every error in the README's Errors table should still be thrown with the same message.

If your change affects size, re-run the benchmark script from the README and include the before and after numbers.

## Coding guidelines

- **No dependencies and no build step.** The codec must stay a single plain file that works both as a browser classic script and as a Node.js CommonJS module.
- **Keep both entry points working:** `require("./jsonfbd-1.0.1.js")`, `window.JSONFBD`, and the browser globals `parseJSONFBD` and `stringifyJSONFBD`.
- **Never repair input silently.** Validation failures throw a `SyntaxError` (or `RangeError` for unsafe numbers) with a path such as `Data[0].items[2]`.
- **Keep the license banner** (`/*! … */`) at the top of the codec file.
- Match the existing style: 2-space indentation and small, focused functions.
- Keep the codec small. Explain any noticeable growth in file size in your pull request.

## Format changes

JSONFBD files written today must keep decoding the same way. For any change to the envelope, definitions, alias syntax or key-resolution rules:

1. Open an issue describing the problem, the proposed rule and an example document.
2. Say whether existing documents still decode identically.
3. Wait for agreement from a maintainer before sending code.
4. Update the Format specification section of the README in the same pull request.

## Reporting bugs

Please include:

- Codec version (for example 1.0.1) and environment (browser and version, or Node.js version).
- The smallest JSON or JSONFBD input that shows the problem. Remove any private or real customer data.
- What you expected and what happened, including the full error message.

## Pull requests

1. Fork the repository and create a branch from `main`, for example `fix/ambiguous-alias-path`.
2. Make one focused change per pull request.
3. Run the round-trip checks above.
4. Update `README.md` if behaviour, the API or error messages change, and add an entry under **Release notes**.
5. If the codec changes, rebuild `jsonfbd-1.0.1.js.zip`.
6. Write a clear commit message in the imperative mood, for example `Reject duplicate child definitions`.
7. Open the pull request and describe what changed and how you tested it.

A maintainer will review it, may ask for changes, and will merge it when it is ready.

## Versioning

The codec follows semantic versioning:

- **Patch** (1.0.x): bug fixes with no change to encoded output.
- **Minor** (1.x.0): new features that keep existing files decoding the same way.
- **Major** (x.0.0): breaking changes to the API or the format.

Maintainers choose the version number and rename the codec file at release time, so please do not rename it in your pull request.

## Conduct

Be respectful and constructive. Focus discussion on the code and the format, assume good intent, and help newcomers. Maintainers may remove comments or contributions that are abusive or off-topic.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE), the same license as the project.

## Maintainers

JSONFBD was developed at Imagene Technologies Pvt. Ltd.

- **Ravi Narhire**, Founder & CTO ([LinkedIn](https://www.linkedin.com/in/ravi-narhire-b854389/))
- **Shashank Mathpati**, Cloud & DevOps Engineer ([LinkedIn](https://www.linkedin.com/in/shashankmathpati/))

Project home page: [jsonfbd.com](https://www.jsonfbd.com) · Email: developer@jsonfbd.com
