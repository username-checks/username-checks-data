# username-checks-data

A maintained, tested continuation of the WhatsMyName username dataset: rules for checking whether a username exists on 755 websites.

The WhatsMyName project was archived on 9 November 2026 and its data is no longer updated. This repository picks it up from that final version, fixes rules that stopped working, and tests every site each week.

**This is an independent project. It is not affiliated with, endorsed by or a successor appointed by WhatsMyName or Micah Hoffman.**

## Use it

The file keeps the original format and passes the original schema, so a tool that reads WhatsMyName data can switch by changing one URL:

```
https://raw.githubusercontent.com/username-checks/username-checks-data/main/wmn-data.json
```

- `wmn-data.json`: the data, same format as WhatsMyName
- `wmn-data-schema.json`: the original WhatsMyName schema, unchanged
- `REPORT.md` and `results.json`: the latest weekly test run
- `CHANGES.md`: what differs from the final WhatsMyName data

## How it is tested

Every Monday a GitHub Actions run checks each site with up to two known accounts and one invented username, then publishes `REPORT.md`:

- **Working**: a known account was found and the invented name was not
- **Blocked**: the site refused the test runner (403, 429, timeouts). The rule may still work from other networks
- **Broken**: the site answered but no known account was found
- **False positive**: the invented name was reported as found

Nothing is removed automatically. One run from one network cannot tell a dead rule from a site that blocks data-centre addresses, so fixes are reviewed and made by hand. New rules that only work with a faked browser identity or borrowed cookies are not accepted. 14 rules inherited from WhatsMyName send a browser User-Agent or a cookie header, as they did in the original data.

Run it yourself with Node 22 or later, no install needed:

```
node scripts/verify.mjs
```

## Contributing

Open an issue or a pull request. A fixed or new rule needs a real account in `known`, and it must not report an invented username as found.

## Credits and licence

- Based on [WhatsMyName](https://github.com/WebBreacher/WhatsMyName) by Micah Hoffman and contributors, licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). This dataset is shared under the same licence (see `LICENSE`), and the changes are listed in `CHANGES.md`.
- Some rules are adapted from [Maigret](https://github.com/soxoj/maigret) and [Sherlock](https://github.com/sherlock-project/sherlock), both MIT licensed (see `NOTICE.md`).

Maintained by Ayan Malik of [WhatsMyName App](https://whatsmynameapp.us), an independent username search site that uses this data. It is also not affiliated with the WhatsMyName project.
