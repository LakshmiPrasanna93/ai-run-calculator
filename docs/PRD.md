# PRD: AI Run Calculator

| | |
|---|---|
| Author | Lakshmi Prasanna |
| Status | Prototype complete |
| Last updated | December 2026 |

## 1. Summary

A browser-based calculator that estimates what an AI feature costs to run over 12 months. The user describes the workload once, adds up to three ways to run it (pay-per-token API or self-hosted GPUs, in any location), and gets monthly and yearly costs under conservative, normal and worst-case scenarios. A business-case view sets that cost against the value of a hypothetical enterprise rollout: implementation and operating costs, employee hours saved, payback, break-even adoption and year-1 ROI.

## 2. Problem

Before an AI feature ships, product, engineering and finance need to agree what it will cost to run. Today that estimate is:

- **Single-path:** built for one model and one hosting choice, so the API-versus-self-hosting question is argued, not measured.
- **Flat:** yearly cost is taken as 12 × one month, ignoring user growth and the adoption ramp.
- **Single-number:** there is an "expected" figure but no ceiling, so nobody can say what happens if usage spikes.
- **Incomplete:** the vector store, observability and storage around the model are added late, or forgotten.
- **Brittle:** prices and volumes are buried in formulas, so a price change means rebuilding the sheet.
- **Cost without value:** the run bill is presented on its own, so the funding question ("does this pay back, and how much adoption do we need?") is answered in a separate deck with different assumptions.

## 3. Users and jobs

| User | Job to be done |
|---|---|
| Product manager | "Show leadership what this feature will cost, the range, and the ceiling, before we commit." |
| Engineering lead | "Compare a hosted API with running an open model on our own GPUs, like for like." |
| Finance partner | "Give me a monthly budget line and the worst case I need to plan for." |
| Business sponsor | "Tell me if this pays back in year 1, when, and how many employees need to use it." |

## 4. Goals and non-goals

**Goals**

1. Produce a 12-month cost, month by month, for each setup and scenario in under five minutes of input.
2. Compare API and self-hosted setups on the same workload.
3. Make the worst case a defensible ceiling, not a guess.
4. Stay correct when prices change: every price is an input.
5. Turn the cost into a business case: ROI, payback and the adoption needed to break even, using the same workload and prices.

**Non-goals (v1)**

- Value beyond time saved (revenue, quality, risk reduction)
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
| R15 | Business case inputs: eligible employees, adoption at launch and target, months to target, hours saved per active user per week, loaded hourly cost, share of saved time realised as value | P0 |
| R16 | One-time implementation items and monthly operating items, any number of each | P0 |
| R17 | Business case outputs for the selected setup: year-1 ROI, year-2 run-rate ROI, payback month, break-even adoption (with and without implementation), hours saved, value | P0 |
| R18 | Business case for every setup under all three scenarios, and month by month | P1 |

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
| Business case: active users | employees × adoption share (ramping from launch to target) |
| Business case: value | active users × hours saved per week × (working days ÷ 5) × loaded hourly cost × realisation; × usage multiplier in conservative |
| Business case: cost | implementation (month 1) + monthly operations + AI run cost from the engine, with employees as users and no growth |
| Year-1 productivity-value ROI | (12-month estimated value − 12-month cost) ÷ 12-month cost. Value is productivity, not cash savings |
| Year-2 run-rate ROI | (month-12 value − month-12 operations and run cost) ÷ month-12 operations and run cost |
| Payback | first month where cumulative value ≥ cumulative cost |
| Break-even adoption | lowest flat adoption share at which 12-month value = 12-month cost, found by bisection |

## 7. Key decisions

| Decision | Options considered | Choice and reason |
|---|---|---|
| Worst-case definition | (a) 2× normal; (b) everyone at 100% of the cap | **(b)**. A ceiling backed by the product's own cap can't be argued down, and it tells you whether the cap itself is set right |
| Yearly figure | 12 × one month, or a sum of modelled months | **Sum of modelled months**, so growth and ramp-up show |
| Vendors and prices | Preset vendor price lists, or generic inputs | **Generic inputs** with illustrative samples. Price lists go stale; the method doesn't |
| Format | Spreadsheet, or a web calculator | **Web calculator**: shareable as a link, no formulas to break, instant comparison |
| Number of setups | Unlimited, or a fixed number | **Up to 3** keeps the comparison readable |
| Caching on self-hosted | Price discount, or throughput gain | **Throughput gain**, entered in the throughput input, which is how it behaves |
| Business case workload | A separate set of usage inputs, or the same workload with employees as users | **The same workload**, so the cost model and the business case can't disagree about usage |
| Break-even measure | Dollar amount, months, or adoption | **Adoption**, because it's the lever a sponsor controls; payback month is shown alongside |
| Value of saved time | Full loaded cost, or a realisation share | **Realisation share, default 40%**. Counting every saved hour at full cost overstates ROI and is the first thing finance challenges |
| Worst case in the business case | Scale value with usage, or hold value at normal | **Hold value at normal**: a cost ceiling with no extra benefit is the stress test that matters |

## 8. Success measures (if this were a product)

| Measure | Target |
|---|---|
| Time from first input to a shared estimate | Under 10 minutes |
| Estimates later checked against actual month-3 spend | Within ±25% on the normal scenario |
| Share of AI feature reviews that include a worst-case ceiling | 100% |
| Funding reviews that use the business case's break-even adoption as a launch target | Majority |

## 9. Test plan

21 unit tests on the engine (`tests/engine.test.js`), all passing:

- API cost, caching, the 100% hit-rate cap, discount and regional uplift
- Self-hosted: the always-on floor at low volume, token-driven scaling at high volume
- Worst case uses the cap from month 1 with no ramp
- Ramp-up from launch to steady state; compounding growth and its scenario multiplier
- Infrastructure maths; yearly = sum of months
- With the sample inputs, conservative < normal < worst for every setup
- Zero users and bad inputs (negative, blank, text) never produce NaN
- Business case: the value formula; run cost taken from the engine; implementation only in month 1; ROI, payback and year-2 run rate; break-even adoption gives value = cost; no break-even when even full adoption falls short; worst case raises cost but not value; bad inputs stay finite

## 10. Risks and open questions

| Risk | Mitigation |
|---|---|
| Sample prices read as real quotes | Labelled as illustrative on the page and in the README; no vendor names |
| Throughput per GPU varies a lot with model size and batch size | Shown as an editable input with a hint; next version could offer a benchmark-based range |
| Usage figures are guesses before launch | The worst case gives a ceiling that doesn't depend on the guess |
| Open question: should the worst case also stress tokens and cache? | Kept at 1× so the ceiling isolates usage; multipliers are editable |
| Hours saved is the input that moves ROI most, and it's self-reported in most pilots | Break-even adoption is shown next to ROI; a sponsor can test the hours figure by halving it |

## 11. What's next

1. Break-even volume between self-hosting and each API
2. Quality-adjusted cost: the cheapest setup that clears an eval threshold
3. Shareable scenario links
4. Pricing tab: price per seat or request for a target margin
