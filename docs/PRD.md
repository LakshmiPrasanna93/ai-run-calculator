# PRD: AI Run Calculator

| | |
|---|---|
| Author | Lakshmi Prasanna |
| Status | Prototype complete |
| Last updated | December 2026 |

## 1. Summary

A browser-based calculator that estimates what an AI feature costs to run over 12 months. The user describes the workload once, adds up to three ways to run it (pay-per-token API or self-hosted GPUs, in any location), and gets monthly and yearly costs under conservative, normal and worst-case scenarios.

## 2. Problem

Before an AI feature ships, product, engineering and finance need to agree what it will cost to run. Today that estimate is:

- **Single-path:** built for one model and one hosting choice, so the API-versus-self-hosting question is argued, not measured.
- **Flat:** yearly cost is taken as 12 × one month, ignoring user growth and the adoption ramp.
- **Single-number:** there is an "expected" figure but no ceiling, so nobody can say what happens if usage spikes.
- **Incomplete:** the vector store, observability and storage around the model are added late, or forgotten.
- **Brittle:** prices and volumes are buried in formulas, so a price change means rebuilding the sheet.

## 3. Users and jobs

| User | Job to be done |
|---|---|
| Product manager | "Show leadership what this feature will cost, the range, and the ceiling, before we commit." |
| Engineering lead | "Compare a hosted API with running an open model on our own GPUs, like for like." |
| Finance partner | "Give me a monthly budget line and the worst case I need to plan for." |

## 4. Goals and non-goals

**Goals**

1. Produce a 12-month cost, month by month, for each setup and scenario in under five minutes of input.
2. Compare API and self-hosted setups on the same workload.
3. Make the worst case a defensible ceiling, not a guess.
4. Stay correct when prices change: every price is an input.

**Non-goals (v1)**

- People costs (engineering, support, MLOps headcount); these can be added as fixed items
- Live price lookups from providers
- Quality comparison between models
- Pricing the feature to customers

## 5. Requirements

| # | Requirement | Priority |
|---|---|---|
| R1 | Shared workload inputs: users, monthly growth, requests per active user per day, daily cap, active share at launch and steady state, ramp months, working days, model calls per request, input and output tokens per call | P0 |
| R2 | Up to 3 setups, each pay-per-token API or self-hosted GPUs; add, duplicate, remove | P0 |
| R3 | API pricing: input, output and cached-input price per 1M tokens, cache hit rate, discount | P0 |
| R4 | Self-hosted pricing: rate per GPU-hour, throughput per GPU, always-on GPUs, target utilisation | P0 |
| R5 | Hosting location as a label, with an optional regional price uplift | P0 |
| R6 | Infrastructure: any number of fixed monthly items, plus a cost per 1,000 requests | P0 |
| R7 | Three scenarios. Conservative and normal use editable multipliers. Worst case = every user at 100% of the daily cap from month 1 | P0 |
| R8 | Results: 12-month total, monthly average, month 1 and month 12 cost, cost per request, per scenario | P0 |
| R9 | Monthly cost chart for the three scenarios, with month-level detail on hover | P0 |
| R10 | Comparison table of all setups, flagging the lowest normal-scenario cost | P0 |
| R11 | Month-by-month table and CSV export | P1 |
| R12 | All figures in USD; 12-month horizon from a chosen first month | P0 |
| R13 | Blank, negative or non-numeric inputs never produce errors or NaN | P0 |
| R14 | Runs fully in the browser; no data leaves the page | P0 |

## 6. Calculation

| Quantity | Formula |
|---|---|
| Users in month *i* | users at launch × (1 + growth × scenario multiplier)^*i* |
| Active share | rises linearly from the launch level to the steady level over the ramp months |
| Requests | users × active share × requests per day × usage multiplier × working days |
| Requests, worst case | users × daily cap × working days (100% active, no ramp) |
| Tokens | requests × calls per request × tokens per call × token multiplier |
| API model cost | (uncached input × input price + cached input × cached price + output × output price) ÷ 1M × (1 − discount) × (1 + uplift) |
| Self-hosted model cost | max(always-on GPUs × 730, tokens ÷ (throughput × 3,600) ÷ utilisation) × GPU rate × (1 + uplift) |
| Infrastructure | sum of fixed items + requests ÷ 1,000 × variable cost |
| Yearly | sum of the 12 monthly totals |

## 7. Key decisions

| Decision | Options considered | Choice and reason |
|---|---|---|
| Worst-case definition | (a) 2× normal; (b) everyone at 100% of the cap | **(b)**. A ceiling backed by the product's own cap can't be argued down, and it tells you whether the cap itself is set right |
| Yearly figure | 12 × one month, or a sum of modelled months | **Sum of modelled months**, so growth and ramp-up show |
| Vendors and prices | Preset vendor price lists, or generic inputs | **Generic inputs** with illustrative samples. Price lists go stale; the method doesn't |
| Format | Spreadsheet, or a web calculator | **Web calculator**: shareable as a link, no formulas to break, instant comparison |
| Number of setups | Unlimited, or a fixed number | **Up to 3** keeps the comparison readable |
| Caching on self-hosted | Price discount, or throughput gain | **Throughput gain**, entered in the throughput input, which is how it behaves |

## 8. Success measures (if this were a product)

| Measure | Target |
|---|---|
| Time from first input to a shared estimate | Under 10 minutes |
| Estimates later checked against actual month-3 spend | Within ±25% on the normal scenario |
| Share of AI feature reviews that include a worst-case ceiling | 100% |

## 9. Test plan

14 unit tests on the cost engine (`tests/engine.test.js`), all passing:

- API cost, caching, the 100% hit-rate cap, discount and regional uplift
- Self-hosted: the always-on floor at low volume, token-driven scaling at high volume
- Worst case uses the cap from month 1 with no ramp
- Ramp-up from launch to steady state; compounding growth and its scenario multiplier
- Infrastructure maths; yearly = sum of months
- With the sample inputs, conservative < normal < worst for every setup
- Zero users and bad inputs (negative, blank, text) never produce NaN

## 10. Risks and open questions

| Risk | Mitigation |
|---|---|
| Sample prices read as real quotes | Labelled as illustrative on the page and in the README; no vendor names |
| Throughput per GPU varies a lot with model size and batch size | Shown as an editable input with a hint; next version could offer a benchmark-based range |
| Usage figures are guesses before launch | The worst case gives a ceiling that doesn't depend on the guess |
| Open question: should the worst case also stress tokens and cache? | Kept at 1× so the ceiling isolates usage; multipliers are editable |

## 11. What's next

1. Break-even volume between self-hosting and each API
2. Quality-adjusted cost: the cheapest setup that clears an eval threshold
3. Shareable scenario links
4. Pricing tab: price per seat or request for a target margin
