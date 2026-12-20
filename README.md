# AI Run Calculator

A small browser tool for estimating what an AI feature will cost to run over its first year.

[Try it on my portfolio](https://lakshmiprasanna93.github.io/#ai-run-calculator) · [Read the PRD](docs/PRD.md)

## Contents

[Executive summary](#executive-summary) · [Problem and target user](#problem-and-target-user) · [My role](#my-role) · [Product decisions](#product-decisions) · [Evidence and results](#evidence-and-results) · [Limitations](#limitations) · [Next decision](#next-decision) · [Technical documentation](#technical-documentation)

## Executive summary

You describe the workload once: how many people will use it, how often, and how much text goes in and out of the model. Then you add up to three ways of running it, such as a hosted API priced per token or an open model on your own GPUs, and the calculator gives you a month-by-month bill under three scenarios: conservative, normal and worst case.

On the sample workload, a small model through an API costs about $10,000 a year against $84,000 for self-hosting, while the large-model API's worst case is nine times its normal cost. A single "expected" number hides both of those.

## Problem and target user

**Who:** the product, engineering and finance people who have to agree what an AI feature will cost to run before it ships.

Every AI feature I've worked on has reached the same meeting: someone asks what it will cost to run, and the answer is a spreadsheet built the night before. It usually assumes one model, takes one month's cost and multiplies it by twelve, and leaves out the vector store and logging that sit around the model. When the model or the usage estimate changes, someone rebuilds it.

I wanted something I could reuse. It should compare an API with self-hosting on the same workload, show how cost grows as adoption ramps up, and give a ceiling that finance can plan against.

## My role

Author of the [PRD](docs/PRD.md) and builder of the prototype: the cost model, the scenario design, the calculator and its tests.

## Product decisions

- **One shared workload for every setup.** Each setup is costed against the same users, requests and tokens, so the comparison is fair.
- **Worst case is a ceiling, not a forecast.** Every user is active from the first month and uses their full daily cap, with no ramp-up. I chose this over something like "twice normal" because a ceiling tied to the product's own cap is hard to argue with, and it also tells you whether the cap is set at a sensible level.
- **Yearly cost is the sum of twelve modelled months**, not twelve times one month, so growth and ramp-up are included.
- **The infrastructure around the model is part of the bill:** fixed monthly items plus a cost per 1,000 requests.
- **No caching discount for self-hosted setups.** Prefix caching on your own hardware raises throughput rather than lowering a price, so it belongs in the throughput figure.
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

All 14 engine tests pass. They cover API and cached pricing, discounts and regional uplift, the GPU floor at low volume and GPU scaling at high volume, ramp-up, compounding growth, the worst-case cap, the infrastructure maths, yearly totals, the order of the three scenarios, and inputs that are blank, negative or not numbers.

## Limitations

- **This is a prototype.** The sample prices and volumes are made up to show how it works. They are not quotes from any provider. All figures are in US dollars.
- **It costs, it doesn't judge quality.** "Cheapest" is only useful if the cheaper model's answers are good enough, and the calculator can't tell you that yet.
- **What it leaves out:** people costs, fine-tuning, and provider-specific charges for network egress or storage. If they matter for your estimate, add them as fixed monthly items.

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

### Running it

Open `index.html` in a browser. It's a single file with nothing to install, and nothing you type leaves the page.

To run the tests (Node 18 or later):

```bash
node --test tests/engine.test.js
```

All 14 tests pass. They cover API and cached pricing, discounts and regional uplift, the GPU floor at low volume and GPU scaling at high volume, ramp-up, compounding growth, the worst-case cap, the infrastructure maths, yearly totals, the order of the three scenarios, and inputs that are blank, negative or not numbers.

If you change anything in `src/`, rebuild the page with:

```bash
python3 build.py
```

### How the repo is laid out

```
index.html            the calculator, built from src/
build.py              puts the page together
src/engine.js         the cost calculations, with no UI code
src/ui.js             inputs, results, chart and CSV copy
src/calculator.html   calculator markup
src/calculator.css    calculator styles
src/section.html      the page text around the calculator
tests/engine.test.js  unit tests for the engine
docs/PRD.md           product requirements
```
