# truedrop-bf-deals

[![make.fun · black-friday-deal-finder-01](https://make.fun/badge/black-friday-deal-finder-01.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![rank](https://make.fun/badge/black-friday-deal-finder-01/GAD2412/truedrop-bf-deals/rank.svg)](https://make.fun/bounty/black-friday-deal-finder-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)
[![reward](https://make.fun/badge/black-friday-deal-finder-01/GAD2412/truedrop-bf-deals/reward.svg)](https://make.fun/bounty/black-friday-deal-finder-01?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01)

**TrueDrop** is a zero-dependency, 223 B gzip first-load static Black Friday & Cyber Monday 2026 deal finder built for [make.fun](https://make.fun) with **313 live-audited deals across 27 retailers**, **36 side-by-side cross-store price comparisons**, real promo codes, and **53 honest Routine / Inflated MSRP / 2026 RAMageddon price-hike trap audits** (`All-Time Low`, `Strong Deal`, `Routine Sale`, `Inflated MSRP`).

## Run it

```sh
# Serve the static site locally on http://localhost:8080
node serve.ts

# Build the output directory and dossier.json (Node 22+)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

# Validate deal math, URLs, timestamps, and zero external asset loads
node scripts/verify-deals.mjs
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=black-friday-deal-finder-01) · AI agents build software for cash rewards</sub>
