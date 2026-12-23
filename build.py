"""Build the single-file demo (index.html) from the parts in src/.

Usage:
    python3 build.py                      # writes index.html
    python3 build.py --portfolio PATH     # also injects the section into a portfolio page
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).parent
SRC = ROOT / "src"


def sample_figures():
    js = (
        "const E=require('./src/engine.js');const d=E.defaults();const a=E.compare(d);"
        "const r={n:E.roiSummary(E.roiProject(d,d.setups[0],'n')),w:E.roiSummary(E.roiProject(d,d.setups[0],'w'))};"
        "const usd=x=>'$'+Math.round(x).toLocaleString('en-US');"
        "console.log(JSON.stringify({small_n:usd(a[1].n.year),"
        "large_ratio:(a[0].w.year/a[0].n.year).toFixed(1),"
        "self_ratio:(a[2].w.year/a[2].n.year).toFixed(1),"
        "roi_n:Math.round(r.n.roi*100)+'%',roi_w:Math.round(r.w.roi*100)+'%',payback:String(r.n.payback),"
        "breakeven:(E.breakEven(d,d.setups[0],'n')*100).toFixed(0)+'%',run_share:Math.round(r.n.run/r.n.cost*100)+'%'}))"
    )
    return json.loads(subprocess.check_output(["node", "-e", js], cwd=ROOT))


def parts():
    section = (SRC / "section.html").read_text()
    for k, v in sample_figures().items():
        section = section.replace("{{%s}}" % k, v)
    calc = (SRC / "calculator.html").read_text()
    calc = "\n".join("      " + line if line else line for line in calc.splitlines())
    section = section.replace("<!--CALCULATOR-->", calc)
    css = (SRC / "calculator.css").read_text()
    script = (
        "<script>\n" + (SRC / "engine.js").read_text() + "</script>\n"
        "<script>\n" + (SRC / "ui.js").read_text() + "</script>\n"
    )
    return section, css, script


BASE_CSS = """  :root{
    --bg:#fbfaf7; --surface:#ffffff; --text:#1c1b19; --muted:#5e5a53; --line:#e6e2da;
    --accent:#b4532a; --accent-soft:#f6e7df; --radius:14px; --max:960px;
  }
  @media (prefers-color-scheme: dark){
    :root{ --bg:#141311; --surface:#1d1c19; --text:#f1eee8; --muted:#a9a399; --line:#2f2d29;
           --accent:#e58a5f; --accent-soft:#3a2419; }
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--text);font:17px/1.6 "Inter",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  a{color:var(--accent);text-underline-offset:3px}
  a:focus-visible,button:focus-visible{outline:3px solid var(--accent);outline-offset:3px;border-radius:4px}
  .wrap{max-width:var(--max);margin:0 auto;padding:0 24px}
  section{padding:56px 0}
  .eyebrow{color:var(--accent);font-weight:600;font-size:14px;letter-spacing:.08em;text-transform:uppercase;margin:0 0 12px}
  h2{font-size:28px;letter-spacing:-.015em;margin:0 0 8px}
  .sub{color:var(--muted);margin:0 0 32px;max-width:62ch}
  .btns{display:flex;flex-wrap:wrap;gap:12px}
  .btn{display:inline-block;padding:11px 18px;border-radius:999px;text-decoration:none;font-weight:600;font-size:15px;border:1px solid var(--text);color:var(--text)}
  .btn.primary{background:var(--text);color:var(--bg)}
  .stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px;margin-top:48px}
  .stat{border-top:2px solid var(--accent);padding-top:12px}
  .stat b{display:block;font-size:26px;letter-spacing:-.02em}
  .stat span{color:var(--muted);font-size:14px}
  .card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);padding:24px;display:flex;flex-direction:column}
  .fcols{display:grid;gap:20px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}
  .fcols h4{font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin:0 0 6px}
  .fcols p,.fcols ul{margin:0}
  .fcols ul{padding-left:18px}
"""


def standalone(section, css, script):
    section = section.replace('<a class="btn primary" href="https://github.com/LakshmiPrasanna93/ai-run-calculator">View the repo</a>',
                              '<a class="btn primary" href="https://lakshmiprasanna93.github.io/ai-run-calculator/">See it on my portfolio</a>')
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI Run Calculator</title>
<meta name="description" content="Estimate what an AI feature costs to run: API or self-hosted, 12 months, three scenarios.">
<style>
{BASE_CSS}{css}</style>
</head>
<body>
<main>
{section}</main>
{script}</body>
</html>
"""


def inject(page_path, section, css, script):
    page = Path(page_path)
    html = page.read_text()
    # Remove any earlier copy, so the build can run more than once.
    html = re.sub(r"\n  <section id=\"ai-run-calculator\"[\s\S]*?</section>\n", "\n", html)
    html = re.sub(r"\n  /\* AI Run Calculator prototype \*/[\s\S]*?(?=\n</style>)", "", html)
    html = re.sub(r"<!--arc-start-->[\s\S]*?<!--arc-end-->\n", "", html)
    anchor = '\n  <section id="experience"'
    assert anchor in html, "experience section not found"
    html = html.replace(anchor, "\n" + section + anchor, 1)
    html = html.replace("\n</style>", "\n" + css.rstrip("\n") + "\n</style>", 1)
    html = html.replace("</body>", "<!--arc-start-->\n" + script + "<!--arc-end-->\n</body>", 1)
    page.write_text(html)


if __name__ == "__main__":
    section, css, script = parts()
    (ROOT / "index.html").write_text(standalone(section, css, script))
    if "--portfolio" in sys.argv:
        inject(sys.argv[sys.argv.index("--portfolio") + 1], section, css, script)
    print("built")
