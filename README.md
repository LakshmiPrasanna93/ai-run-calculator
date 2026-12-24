# AI Run Calculator

A small browser tool for estimating what an AI feature will cost to run over its first year, and whether it pays back.

[Try it on my portfolio](https://lakshmiprasanna93.github.io/ai-run-calculator/) · [Read the PRD](docs/PRD.md)

## Contents

[Executive summary](#executive-summary) · [Problem and target user](#problem-and-target-user) · [My role](#my-role) · [Product decisions](#product-decisions) · [Evidence and results](#evidence-and-results) · [Limitations](#limitations) · [Next decision](#next-decision) · [Technical documentation](#technical-documentation)

## Executive summary

You describe the workload once: how many people will use it, how often, and how much text goes in and out of the model. Then you add up to three ways of running it, such as a hosted API priced per token or an open model on your own GPUs, and the calculator gives you a month-by-month bill under three scenarios: conservative, normal and worst case. A business-case view then sets that bill against the value of a hypothetical enterprise rollout: implementation and operating costs, employee hours saved, payback, break-even adoption and an estimated year-1 productivity-value ROI.

On the sample workload, a small model through an API costs about $10,000 a year against $84,000 for self-hosting, while the large-model API's worst case is nine times its normal cost. A single "expected" number hides both of those. In the sample business case, the large-model API returns 243% in year 1, pays back in month 4 and breaks even once 13% of employees use it. The model bill is only 14% of year-1 cost.

## Problem and target user

**Who:** the product, engineering and finance people who have to agree what an AI feature will cost to run before it ships, and the business sponsor who has to decide whether it's worth funding.

Every AI feature I've worked on has reached the same meeting: someone asks what it will cost to run, and the answer is a spreadsheet built the night before. It usually assumes one model, takes one month's cost and multiplies it by twelve, and leaves out the vector store and logging that sit around the model. When the model or the usage estimate changes, someone rebuilds it.

I wanted something I could reuse. It should compare an API with self-hosting on the same workload, show how cost grows as adoption ramps up, and give a ceiling that finance can plan against. And because a cost on its own doesn't get a feature funded, it should answer the sponsor's question too: does this pay back, when, and how many people need to use it?

## My role

| | |
|---|---|
| **My contribution** | I chose the problem and set the scope: any model or hosting choice side by side, a 12-month view, a worst case where every user hits the cap, and ROI stated as productivity value, not cash savings. |
| **Development** | AI-assisted, under my direction. |
| **AI in the product** | **None.** It estimates what AI costs using formulas, and never calls a model. |
| **Evidence and docs** | [PRD](docs/PRD.md) · [worked example and sensitivity check](#evidence-and-results), on made-up prices · 21 tests. Not checked against a real bill yet. |

## Product decisions

- **One shared workload for every setup.** Each setup is costed against the same users, requests and tokens, so the comparison is fair.
- **Worst case is a ceiling, not a forecast.** Every user is active from the first month and uses their full daily cap, with no ramp-up. I chose this over something like "twice normal" because a ceiling tied to the product's own cap is hard to argue with, and it also tells you whether the cap is set at a sensible level.
- **Yearly cost is the sum of twelve modelled months**, not twelve times one month, so growth and ramp-up are included.
- **The infrastructure around the model is part of the bill:** fixed monthly items plus a cost per 1,000 requests.
- **No caching discount for self-hosted setups.** Prefix caching on your own hardware raises throughput rather than lowering a price, so it belongs in the throughput figure.
- **The business case reuses the cost model's workload.** The company's employees become the users and the adoption ramp sets the active share, so the run cost and the business case can't disagree about usage.
- **Break-even is stated as adoption,** the share of employees who must use the feature, because that's the number a sponsor can actually drive. Payback month sits next to it.
- **Only 40% of saved time counts as value by default.** Counting every saved hour at full cost overstates ROI, and it's the first thing finance challenges.
- **The worst case raises cost but not value.** It shows what happens to ROI if the bill hits its ceiling and nobody gets more out of it.
- **Nothing leaves the page.** It's a single file with nothing to install.

## Evidence and results

The sample has 2,000 users at launch, 6% growth a month, five requests a day and a cap of 20.

| Setup | Conservative | Normal | Worst case | Worst vs normal |
|---|---:|---:|---:|---:|
| Hosted API, large model | $24,705 | $43,277 | $393,788 | 9.1× |
| Hosted API, small model | $8,185 | $9,950 | $44,040 | 4.4× |
| Self-hosted, open model | $83,951 | $84,180 | $104,024 | 1.2× |

At this volume the small model through an API is the cheapest by a wide margin, as long as its answers are good enough. Self-hosting is the most expensive, because two GPUs running around the clock cost about $5,800 a month whether anyone uses them or not.

The same floor also makes self-hosting the most predictable option: its worst case is only 1.2 times its normal cost, while the large-model API's worst case is nine times its normal. A single "expected" number hides that difference.

### Business case

The sample business case is a company of 5,000 employees, adoption rising from 20% to 60% over six months, one hour a week saved, a $45 loaded hourly cost and 40% of saved time turned into value. Implementation is $250,000 and operations $25,000 a month.

**What the ROI measures.** The business case separates three things that are easy to blur:

| | What it is | In the sample, year 1 |
|---|---|---:|
| **Capacity released** | Employee hours freed up for other work | 121,800 hours |
| **Economic value** | An estimate of what those hours are worth: hours × loaded hourly cost × the 40% that's realistically reused | $2.19M |
| **Cash savings** | An actual drop in spending, such as fewer contractors, lower overtime or hiring avoided | Not modelled |

The ROI here is an **estimated productivity-value ROI**: economic value against real costs. It isn't a promised financial return. Freed-up hours only become cash savings if the company changes how it spends, for example by not backfilling roles or by cutting outsourced work, and that's a decision for the business, not something the calculator can assume. The costs, on the other hand, are real cash. When I present this to finance, I show the value as capacity first and dollars second, and name the spending decision that would turn it into savings.

| Setup | AI run cost, year 1 | Total cost, year 1 | Productivity-value ROI, normal | Productivity-value ROI, worst case | Payback | Break-even adoption |
|---|---:|---:|---:|---:|---:|---:|
| Hosted API, large model | $89,610 | $639,610 | 243% | 76% | Month 4 | 13% |
| Hosted API, small model | $14,457 | $564,457 | 288% | 252% | Month 4 | 12% |
| Self-hosted, open model | $84,858 | $634,858 | 245% | 204% | Month 4 | 14% |

Two things stand out. The model bill is a small part of the business case, 14% of year-1 cost even for the large model, so implementation, operations and adoption decide whether the feature pays back. And the setup choice matters most in the worst case: if the large-model bill hits its ceiling, year-1 productivity-value ROI falls from 243% to 76%, while the self-hosted setup barely moves.

### Sensitivity: what if the time saved is overstated?

Hours saved is the input that moves ROI most, and in pilots it's usually self-reported. So I halved it: same 5,000-employee rollout on the large-model API, with 30 minutes saved per active employee per week instead of one hour. Nothing else changes.

| Year 1 | 1 hour saved a week | 30 minutes saved a week |
|---|---:|---:|
| Productivity-value ROI, normal | 243% | 71% |
| Productivity-value ROI, worst-case run bill | 76% | −12% |
| Payback, normal | Month 4 | Month 7 |
| Payback, worst-case run bill | Month 6 | Not within 12 months |
| Break-even adoption | 13% | 27% |

Halving the time saved halves the value, from $2.19M to $1.10M, while cost stays at $640K, so productivity-value ROI falls by more than two-thirds. Put that together with a run bill at its ceiling ($1.25M) and a business case that looked comfortably positive no longer covers its cost in year 1, even before asking how much of the value would ever show up as cash. The adoption needed to break even roughly doubles, from about 1 employee in 8 to more than 1 in 4.

The takeaway: a strong ROI estimate can turn negative when the productivity assumption is optimistic and running costs climb at the same time. Before funding, I'd ask for measured time saved from a pilot rather than a survey estimate, and set a launch adoption target above the break-even level with room to spare.

### Tests

All 21 engine tests pass. They cover API and cached pricing, discounts and regional uplift, the GPU floor at low volume and GPU scaling at high volume, ramp-up, compounding growth, the worst-case cap, the infrastructure maths, yearly totals, the order of the three scenarios, and inputs that are blank, negative or not numbers. Seven of them cover the business case: the value formula, how run cost flows in from the engine, ROI, payback, the year-2 run rate, break-even adoption, and how the scenarios change value and cost.

## Limitations

- **This is a prototype.** The sample prices and volumes are made up to show how it works. They are not quotes from any provider. All figures are in US dollars.
- **It costs, it doesn't judge quality.** "Cheapest" is only useful if the cheaper model's answers are good enough, and the calculator can't tell you that yet.
- **What it leaves out:** fine-tuning, and provider-specific charges for network egress or storage. If they matter for your estimate, add them as fixed monthly items. People costs go in the business case's implementation and operations items.
- **Time saved is the only value counted.** Revenue gains, quality improvements and risk reduction are left out, which keeps the ROI cautious. In the other direction, the value is productivity, not cash: see [What the ROI measures](#business-case). Hours saved is also the input that moves ROI most, and it's usually self-reported in pilots. The [sensitivity example](#sensitivity-what-if-the-time-saved-is-overstated) shows what halving it does.

## Next decision

**Add the monthly volume at which self-hosting becomes cheaper than each API.** The sample shows self-hosting losing at 2,000 users because of its GPU floor; the break-even volume turns that into the question teams actually ask: at what scale does it flip?

After that:
- A quality score for each setup, so the answer becomes "the cheapest setup that's good enough" rather than just "the cheapest"
- Shareable links for a set of inputs
- A pricing view: what to charge per seat or per request to hold a target margin

## Technical documentation

### What you can enter

The **workload** is shared by every setup, so the comparison is fair:

- users at launch and monthly user growth
- requests per active user per day, and the daily cap per user
- the share of users who are active at launch, the share at steady state, and how many months it takes to get there
- working days per month
- model calls per request (agents and tool use make this more than one)
- input and output tokens per call

Each **setup** is one way of running the feature:

- *Pay-per-token API:* input, output and cached-input prices per million tokens, the cache hit rate, and any negotiated discount
- *Self-hosted on GPUs:* the hourly GPU rate, throughput per GPU, how many GPUs stay on all the time, and target utilisation
- where it's hosted, with an optional regional price uplift
- the infrastructure around the model, as fixed monthly line items plus a cost per 1,000 requests

The **business case** describes a hypothetical company rolling the feature out to its own employees:

- eligible employees, adoption at launch and at target, and months to reach the target
- hours saved per active user per week, loaded cost per hour, and the share of saved time that turns into value
- one-time implementation items (integration, security review, training) and monthly operating items (support, enablement, governance)

### The three scenarios

**Normal** is your best estimate, with usage ramping up to its steady level.

**Conservative** assumes lighter use: by default 70% of the normal requests, half the user growth, 10% fewer tokens per call and a slightly better cache hit rate.

**Worst case** is a ceiling, not a forecast. Every user is active from the first month and uses their full daily cap, with no ramp-up. I chose this over something like "twice normal" because a ceiling tied to the product's own cap is hard to argue with, and it also tells you whether the cap is set at a sensible level.

The conservative and normal multipliers can be changed in the calculator.

### How the numbers are worked out

- **Requests** = users × share active × requests per active user per day × working days
- **Tokens** = requests × model calls per request × tokens per call, with input and output counted separately
- **API cost** = uncached input at the input price, plus cached input at the cached price, plus output at the output price (all per million tokens), less any discount, plus any regional uplift
- **Self-hosted cost** = GPU-hours × hourly rate. GPU-hours are the larger of two figures: the always-on GPUs running 730 hours a month, or the hours the token volume needs at your throughput and utilisation.
- **Infrastructure** = the fixed monthly items + requests ÷ 1,000 × the variable cost
- **Yearly cost** is the sum of the twelve modelled months. It's not twelve times one month, so growth and ramp-up are included.

Self-hosted setups don't get a caching discount. Prefix caching on your own hardware raises throughput rather than lowering a price, so it belongs in the throughput figure.

For the business case:

- **Value** = active users × hours saved per week × working weeks × loaded cost per hour × the share of saved time that becomes value
- **Cost** = implementation in month 1, plus monthly operations, plus the AI run cost from the engine, with employees as users and no headcount growth
- **Year-1 productivity-value ROI** = (estimated economic value − cost) ÷ cost over the 12 modelled months. Cash savings aren't modelled. A second figure shows year 2 at the month-12 run rate, once implementation is paid and adoption is steady.
- **Payback** is the first month in which cumulative value covers cumulative cost.
- **Break-even adoption** is the share of employees who must be active every month for year-1 value to cover year-1 cost. A second figure leaves out implementation, for the ongoing case.
- Conservative scales value by its usage multiplier, since lighter use saves fewer hours. Worst case raises the run bill to its ceiling and keeps normal value.

### Running it

Open `index.html` in a browser. It's a single file with nothing to install, and nothing you type leaves the page.

To run the tests (Node 18 or later):

```bash
node --test tests/engine.test.js
```

All 21 tests pass.

If you change anything in `src/`, rebuild the page with:

```bash
python3 build.py
```

### How the repo is laid out

```
index.html            the calculator, built from src/
build.py              puts the page together
src/engine.js         the cost and business-case calculations, with no UI code
src/ui.js             inputs, results, chart, business case and CSV copy
src/calculator.html   calculator markup
src/calculator.css    calculator styles
src/section.html      the page text around the calculator
tests/engine.test.js  unit tests for the engine
docs/PRD.md           product requirements
```
