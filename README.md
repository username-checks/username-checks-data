<p align="center">
  <img src="assets/banner.svg" alt="username-checks-data: maintained, tested username detection rules for 755 websites" width="100%">
</p>

<p align="center">
  <a href="results.json"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fusername-checks%2Fusername-checks-data%2Fmain%2Fresults.json&query=%24.summary.sites&label=sites&color=2f81f7&style=flat-square" alt="Sites"></a>
  <a href="REPORT.md"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fusername-checks%2Fusername-checks-data%2Fmain%2Fresults.json&query=%24.summary.working&label=working&color=2ea043&style=flat-square" alt="Working"></a>
  <a href="REPORT.md"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fusername-checks%2Fusername-checks-data%2Fmain%2Fresults.json&query=%24.summary.false_positive&label=false%20positives&color=8957e5&style=flat-square" alt="False positives"></a>
  <a href="REPORT.md"><img src="https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fraw.githubusercontent.com%2Fusername-checks%2Fusername-checks-data%2Fmain%2Fresults.json&query=%24.date&label=last%20verified&color=6e7681&style=flat-square" alt="Last verified"></a>
  <a href="https://github.com/username-checks/username-checks-data/actions/workflows/verify.yml"><img src="https://img.shields.io/github/actions/workflow/status/username-checks/username-checks-data/verify.yml?label=weekly%20test&style=flat-square" alt="Weekly test"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-CC%20BY--SA%204.0-d29922?style=flat-square" alt="License: CC BY-SA 4.0"></a>
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#how-it-is-tested">How it is tested</a> ·
  <a href="REPORT.md">Latest report</a> ·
  <a href="CHANGES.md">Changes</a> ·
  <a href="#contributing">Contributing</a>
</p>

---

A maintained, tested continuation of the **WhatsMyName** username dataset: rules that tell a tool whether a username exists on a given website.

The WhatsMyName project was archived on **9 November 2026**, and its data is no longer updated. This repository picks it up from that final version, repairs rules that stopped working, and tests every site each week.

> [!IMPORTANT]
> This is an independent project. It is not affiliated with, endorsed by or a successor appointed by WhatsMyName or Micah Hoffman.

<p align="center">
  <a href="REPORT.md"><img src="assets/status.svg" alt="Latest weekly verification results" width="760"></a>
</p>

## Quick start

The file keeps the original WhatsMyName format and passes the original schema. A tool that already reads WhatsMyName data can switch by changing one URL:

```diff
- https://raw.githubusercontent.com/WebBreacher/WhatsMyName/main/wmn-data.json
+ https://raw.githubusercontent.com/username-checks/username-checks-data/main/wmn-data.json
```

<details>
<summary><b>JavaScript</b></summary>

```js
const url = 'https://raw.githubusercontent.com/username-checks/username-checks-data/main/wmn-data.json'
const { sites } = await (await fetch(url)).json()
console.log(`${sites.length} sites`, sites[0])
```
</details>

<details>
<summary><b>Python</b></summary>

```python
import json, urllib.request

url = "https://raw.githubusercontent.com/username-checks/username-checks-data/main/wmn-data.json"
sites = json.load(urllib.request.urlopen(url))["sites"]
print(len(sites), "sites", sites[0])
```
</details>

### What a rule looks like

```json
{
  "name": "Crowdin",
  "uri_check": "https://crowdin.com/profile/{account}",
  "e_code": 200,
  "e_string": ") – Crowdin",
  "m_code": 404,
  "m_string": "Page Not Found - Crowdin",
  "known": ["erga", "peter", "uehkon89"],
  "cat": "hobby"
}
```

Replace `{account}` with the username and request `uri_check`. The account **exists** when the response has status `e_code` and contains `e_string`. It is **missing** when the status is `m_code` or the body contains `m_string`. The full field list is in [`wmn-data-schema.json`](wmn-data-schema.json).

## What is in this repository

| File | What it is |
|---|---|
| [`wmn-data.json`](wmn-data.json) | The data: 755 sites in the WhatsMyName format |
| [`wmn-data-schema.json`](wmn-data-schema.json) | The original WhatsMyName schema, unchanged |
| [`REPORT.md`](REPORT.md) | The latest weekly test, with every broken and blocked site listed |
| [`results.json`](results.json) | The same results in machine-readable form |
| [`CHANGES.md`](CHANGES.md) | Every difference from the final WhatsMyName data |
| [`scripts/verify.mjs`](scripts/verify.mjs) | The test script, no dependencies |

### Coverage

| Category | Sites | Category | Sites |
|---|---:|---|---:|
| Social | 207 | Business | 32 |
| Gaming | 76 | Music | 25 |
| Tech | 53 | Images | 24 |
| Coding | 52 | Blog | 23 |
| Hobby | 51 | Shopping | 23 |
| Adult | 38 | Art | 18 |
| Finance | 34 | News, video, dating, political, health, archived | 65 |
| Misc | 34 | | |

## How it is tested

Every Monday a GitHub Actions run checks each site with up to two known accounts and one invented username.

```mermaid
flowchart LR
    A[wmn-data.json<br/>755 sites] --> C{Invented name<br/>found?}
    C -- yes --> F[False positive]
    C -- no --> B{Known account<br/>found?}
    B -- yes --> W[Working]
    B -- no, site answered --> X[Broken]
    B -- no, every request refused --> K[Blocked from runner]
    W & F & X & K --> R[REPORT.md<br/>results.json<br/>status chart]
```

| Result | Meaning |
|---|---|
| 🟢 **Working** | A known account was found and the invented name was not |
| 🟡 **Blocked** | The site refused the test runner (403, 429, timeouts). The rule may still work from other networks |
| 🔴 **Broken** | The site answered, but no known account was found |
| 🟣 **False positive** | The invented name was reported as found. Do not trust the rule |

Nothing is removed automatically. One run from one network cannot tell a dead rule from a site that blocks data-centre addresses, so fixes are reviewed and made by hand.

New rules that only work with a faked browser identity or borrowed cookies are not accepted. 14 rules inherited from WhatsMyName set their own headers, as they did in the original data: 11 send a browser User-Agent, 2 send a curl User-Agent and 1 sends a cookie.

Run the test yourself with Node 22 or later, no install needed:

```sh
node scripts/verify.mjs
```

## Contributing

Issues and pull requests are welcome, especially fixes for the sites listed as broken in [`REPORT.md`](REPORT.md). A new or repaired rule needs:

- [x] a real, public account in `known`
- [x] an invented username that it does **not** report as found
- [x] no faked browser identity or borrowed cookies

## Credits and licence

- Based on [WhatsMyName](https://github.com/WebBreacher/WhatsMyName) by Micah Hoffman and contributors, licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). This dataset is shared under the same licence (see [`LICENSE`](LICENSE)), and the changes are listed in [`CHANGES.md`](CHANGES.md).
- Some rules are adapted from [Maigret](https://github.com/soxoj/maigret) and [Sherlock](https://github.com/sherlock-project/sherlock), both MIT licensed (see [`NOTICE.md`](NOTICE.md)).

---

<p align="center">
  Maintained by Ayan Malik of <a href="https://whatsmynameapp.us">WhatsMyName App</a>, an independent username search site that uses this data.<br>
  It is also not affiliated with the WhatsMyName project.
</p>
