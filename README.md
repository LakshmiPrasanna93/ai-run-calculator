# AI Run Calculator

A small browser tool for estimating what an AI feature will cost to run over its first year.

You describe the workload once: how many people will use it, how often, and how much text goes in and out of the model. Then you add up to three ways of running it, such as a hosted API priced per token or an open model on your own GPUs, and the calculator gives you a month-by-month bill under three scenarios: conservative, normal and worst case.

A business-case view then sets that bill against the value. It models a hypothetical enterprise rolling the feature out to its own employees, with implementation and operating costs, employee hours saved, payback month, break-even adoption and year-1 ROI.

[Try it on my portfolio](https://lakshmiprasanna93.github.io/#ai-run-calculator) · [Read the PRD](docs/PRD.md)

This is a prototype. The sample prices and volumes are made up to show how it works. They are not quotes from any provider. All figures are in US dollars.

## Why I built it

Every AI feature I've worked on has reached the same meeting: someone asks what it will cost to run, and the answer is a spreadsheet built the night before. It usually assumes one model, takes one month's cost and multiplies it by twelve, and leaves out the vector store and logging that sit around the model. When the model or the usage estimate changes, someone rebuilds it.

I wanted something I could reuse. It should compare an API with self-hosting on the same workload, show how cost grows as adoption ramps up, and give a ceiling that finance can plan against.

## What you can enter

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

- **Business case:** eligible employees, adoption at launch and at target, months to reach the target, hours saved per active user per week, loaded cost per hour, the share of saved time that turns into value, one-time implementation items and monthly operating items

## The three scenarios

**Normal** is your best estimate, with usage ramping up to its steady level.

**Conservative** assumes lighter use: by default 70% of the normal requests, half the user growth, 10% fewer tokens per call and a slightly better cache hit rate.

**Worst case** is a ceiling, not a forecast. Every user is active from the first month and uses their full daily cap, with no ramp-up. I chose this over something like "twice normal" because a ceiling tied to the product's own cap is hard to argue with, and it also tells you whether the cap is set at a sensible level.

The conservative and normal multipliers can be changed in the calculator.

## How the numbers are worked out

- **Requests** = users × share active × requests per active user per day × working days
- **Tokens** = requests × model calls per request × tokens per call, with input and output counted separately
- **API cost** = uncached input at the input price, plus cached input at the cached price, plus output at the output price (all per million tokens), less any discount, plus any regional uplift
- **Self-hosted cost** = GPU-hours × hourly rate. GPU-hours are the larger of two figures: the always-on GPUs running 730 hours a month, or the hours the token volume needs at your throughput and utilisation.
- **Infrastructure** = the fixed monthly items + requests ÷ 1,000 × the variable cost
- **Yearly cost** is the sum of the twelve modelled months. It's not twelve times one month, so growth and ramp-up are included.

Self-hosted setups don't get a caching discount. Prefix caching on your own hardware raises throughput rather than lowering a price, so it belongs in the throughput figure.

## The business case

A cost estimate alone doesn't tell a sponsor whether to fund the feature. The business case answers that by modelling a hypothetical company that gives the feature to its own staff.

- The workload becomes the company's employees: no headcount growth, and the active share follows the adoption ramp. Requests per user, tokens and the setup's prices still drive the AI run cost, so the business case and the cost model can't drift apart.
- **Value** = active users × hours saved per week × working weeks × loaded cost per hour × the share of saved time that becomes value. The last input defaults to 40%, because not every saved hour turns into more output.
- **Cost** = one-time implementation (integration, security review, training) in month 1, plus monthly operations (support, enablement, governance), plus the AI run cost.
- **Year-1 ROI** = (value − cost) ÷ cost over the 12 modelled months. A second figure shows year 2 at the month-12 run rate, when implementation is paid and adoption is steady.
- **Payback** is the first month in which cumulative value covers cumulative cost.
- **Break-even adoption** is the share of employees who must be active every month for year-1 value to cover year-1 cost. A second figure leaves out implementation, for the ongoing case. I chose adoption over a break-even dollar amount because adoption is the number a sponsor can actually drive.

Conservative scales value down by its usage multiplier, since lighter use saves fewer hours. Worst case raises the run bill to its ceiling but keeps normal value, so it shows what happens to ROI if the bill hits the cap and nobody gets more out of it.

## What the sample data shows

The sample has 2,000 users at launch, 6% growth a month, five requests a day and a cap of 20.

| Setup | Conservative | Normal | Worst case | Worst vs normal |
|---|---:|---:|---:|---:|
| Hosted API, large model | $24,705 | $43,277 | $393,788 | 9.1× |
| Hosted API, small model | $8,185 | $9,950 | $44,040 | 4.4× |
| Self-hosted, open model | $83,951 | $84,180 | $104,024 | 1.2× |

At this volume the small model through an API is the cheapest by a wide margin, as long as its answers are good enough. Self-hosting is the most expensive, because two GPUs running around the clock cost about $5,800 a month whether anyone uses them or not.

The same floor also makes self-hosting the most predictable option: its worst case is only 1.2 times its normal cost, while the large-model API's worst case is nine times its normal. A single "expected" number hides that difference.

The sample business case is a company of 5,000 employees, adoption rising from 20% to 60% over six months, one hour a week saved, a $45 loaded hourly cost and 40% of saved time turned into value. Implementation is $250,000 and operations $25,000 a month.

| Setup | AI run cost, year 1 | Total cost, year 1 | ROI, normal | ROI, worst case | Payback | Break-even adoption |
|---|---:|---:|---:|---:|---:|---:|
| Hosted API, large model | $89,610 | $639,610 | 243% | 76% | Month 4 | 13% |
| Hosted API, small model | $14,457 | $564,457 | 288% | 252% | Month 4 | 12% |
| Self-hosted, open model | $84,858 | $634,858 | 245% | 204% | Month 4 | 14% |

Two things stand out. The model bill is a small part of the business case, 14% of year-1 cost even for the large model, so implementation and operations decide whether the feature pays back. And the setup choice matters most in the worst case: if the large-model bill hits its ceiling, year-1 ROI falls from 243% to 76%, while the self-hosted setup barely moves.

## What it leaves out

Fine-tuning, and provider-specific charges for network egress or storage. If they matter for your estimate, add them as fixed monthly items. People costs belong in the business case's implementation and operations items.

The business case counts time saved as its only value. Revenue gains, quality improvements and risk reduction are left out, which keeps the ROI on the cautious side.

## Running it

Open `index.html` in a browser. It's a single file with nothing to install, and nothing you type leaves the page.

To run the tests (Node 18 or later):

```bash
node --test tests/engine.test.js
```

All 21 tests pass. They cover API and cached pricing, discounts and regional uplift, the GPU floor at low volume and GPU scaling at high volume, ramp-up, compounding growth, the worst-case cap, the infrastructure maths, yearly totals, the order of the three scenarios, and inputs that are blank, negative or not numbers. Seven of them cover the business case: the value formula, how run cost flows in from the engine, ROI, payback, the year-2 run rate, break-even adoption, and how the scenarios change value and cost.

If you change anything in `src/`, rebuild the page with:

```bash
python3 build.py
```

## How the repo is laid out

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

## What I'd add next

- The monthly volume at which self-hosting becomes cheaper than each API
- A quality score for each setup, so the answer becomes "the cheapest setup that's good enough" rather than just "the cheapest"
- Shareable links for a set of inputs
- A pricing view: what to charge per seat or per request to hold a target margin
