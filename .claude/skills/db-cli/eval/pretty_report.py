#!/usr/bin/env python3
"""Renders the db-cli eval as a self-contained HTML page with charts (inline SVG, no deps).

    .claude/skills/db-cli/eval/pretty_report.py LOG_DIR [--commit SHA]
        [--out .claude/skills/db-cli/eval/db-cli-skill.html]
    .claude/skills/db-cli/eval/pretty_report.py .claude/skills/db-cli/eval/db-cli-runs.json

LOG_DIR is the --out folder of run.py (one stream-json log per run); --commit names the HEAD
the arms were archived from. From a LOG_DIR it also writes db-cli-runs.json next to the page:
the parsed metrics of every run plus how they ran, small enough to commit, so the page can be
rebuilt later without the 31 MB of raw logs.
"""

import json, math, re, statistics, sys
from collections import Counter, defaultdict
from datetime import datetime
from html import escape
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from report import TASKS, grade, parse  # noqa: E402

ARMS = ("without", "with")
COL = {"with": "var(--with)", "without": "var(--without)"}
LABEL = {"with": "with the skill", "without": "without the skill"}
METRICS = [  # key, axis label, number format
    ("secs", "wall time (s)", "{:.0f}"),
    ("cost", "cost (¢)", "{:.1f}"),
    ("in_tok", "context tokens (k)", "{:.0f}"),
]
# runs parsed after 9 Dec 2026 also know how much context the task itself added
ADDED = ("ctx_added", "context added by the task (k)", "{:.1f}")
LEGEND = (
    "<div class=legend-top><span class=lw>with the skill</span>"
    "<span class=lwo>without the skill</span></div>"
)
# μ and σ on the curves carry their unit
VS_TITLE = "median per run: with the skill vs without"
UNIT = {"secs": "{}s", "cost": "{}¢", "in_tok": "{}k", "ctx_added": "{}k"}
# what each percentage on a chart is about
NOUN = {"secs": "time", "cost": "cost", "in_tok": "context", "ctx_added": "context"}
# $/MTok, platform.claude.com/docs/en/about-claude/pricing (9 Dec 2026):
# input, cache hit, 5-min cache write, output
PRICES = {"claude-sonnet-5-5": (2, 0.10, 2.50, 10)}


def model_name(model):
    """claude-sonnet-5-5 → Claude Sonnet 5.5"""
    return re.sub(r"-(\d+)-(\d+)$", r" \1.\2", model or "?").replace("-", " ").title()


def cost_formula(model):
    """How the cost of a run follows from its tokens, on that model's API prices."""
    if model not in PRICES:
        return ""
    i, hit, write, o = (f"${x:g}" if x == int(x) else f"${x:.2f}" for x in PRICES[model])
    return (
        f"<small>= input tokens × {i}/M (cache hits {hit}/M, cache writes {write}/M)"
        f" + output tokens × {o}/M</small>"
    )


def init_event(log: Path):
    for line in log.read_text().splitlines():
        if '"subtype":"init"' in line.replace(" ", ""):
            return json.loads(line)
    return {}


def load(src: Path, commit):
    if src.is_file():
        data = json.loads(src.read_text())
        return data["meta"], data["runs"]
    logs = sorted(src.glob("*.jsonl"))
    init = init_event(logs[0])
    stamps = [log.stat().st_mtime for log in logs]
    meta = {
        "model": init.get("model"),
        "claude_code": init.get("claude_code_version"),
        "commit": commit,
        "finished": datetime.fromtimestamp(max(stamps)).strftime("%Y-%m-%d %H:%M"),
        "wall_min": round((max(stamps) - min(stamps)) / 60 + max_secs(logs) / 60, 1),
    }
    runs = []
    for log in logs:
        task_id, arm, i = log.name.split(".")[:3]
        r = parse(log)
        if r is None:
            continue
        r["ok"], r["trap"] = grade(TASKS[task_id], r["answer"])
        runs.append({"task": task_id, "arm": arm, "i": int(i), **r})
    return meta, runs


def max_secs(logs):  # mtime marks a run's end; add the first run's length to get its start
    first = min(logs, key=lambda log: log.stat().st_mtime)
    r = parse(first)
    return r["secs"] if r else 0


def val(r, key):
    """In display units: context tokens in thousands, cost in cents."""
    if key in ("in_tok", "ctx_added"):
        return r[key] / 1000
    return r[key] * 100 if key == "cost" else r[key]


def robust_fit(xs):
    """Median and MAD-sigma: one 107 s straggler must not flatten the whole curve."""
    mu = statistics.median(xs)
    mad = statistics.median(abs(x - mu) for x in xs)
    sigma = 1.4826 * mad or statistics.pstdev(xs)
    return mu, max(sigma, abs(mu) * 0.04) or 1  # floor: 7 identical runs are not a spike


def pdf(x, mu, s):
    return math.exp(-0.5 * ((x - mu) / s) ** 2) / (s * math.sqrt(2 * math.pi))


def gauss_panel(cell, key, fmt, unit="{}", w=300, h=150):
    def bell(x, mu, s):
        return pdf(x, mu, s) / pdf(mu, mu, s)

    pad_l, pad_r, pad_t, pad_b = 10, 10, 26, 40
    fits = {arm: robust_fit([val(r, key) for r in cell[arm]]) for arm in ARMS}
    lo = min(min(mu - 3.2 * s for mu, s in fits.values()), 0)
    hi = max(mu + 3.2 * s for mu, s in fits.values())
    ymax = 1.08  # every curve scaled to the same peak: the width is the story, not the height

    def sx(x):
        return pad_l + (min(max(x, lo), hi) - lo) / (hi - lo) * (w - pad_l - pad_r)

    def sy(y):
        return h - pad_b - y / ymax * (h - pad_b - pad_t)

    out = [
        f'<svg viewBox="0 0 {w} {h}" class=chart role=img>',
        '<defs><marker id=tk viewBox="0 0 2 8" refX=1 refY=4 markerWidth=2 markerHeight=8 '
        'orient=auto markerUnits=userSpaceOnUse><rect width=2 height=8 fill=context-stroke />'
        '</marker></defs>',
    ]
    base = h - pad_b
    out.append(f"<line x1={pad_l} x2={w - pad_r} y1={base} y2={base} class=axis />")
    # runs past the right edge (outliers): named with their unit, repeats counted
    far = {}
    for arm in ARMS:
        vals = sorted(val(r, key) for r in cell[arm] if val(r, key) > hi)
        names = [unit.format(fmt.format(v)) for v in vals]
        far[arm] = ", ".join(
            n + (f" ×{names.count(n)}" if names.count(n) > 1 else "")
            for n in dict.fromkeys(names)
        )
    far_txt = "".join(f'<tspan fill="{COL[a]}">{v} </tspan>' for a, v in far.items() if v)
    if far_txt:
        mut = '<tspan fill="var(--mut)">'
        far_txt = f"{mut}outliers: </tspan>{far_txt}{mut}▶</tspan>"
    far_w = (len("outliers: ") + sum(len(v) + 1 for v in far.values() if v) + 2) * 6.2
    for t in nice_ticks(lo, hi):
        if far_txt and sx(t) + 14 > w - pad_r - far_w:
            continue  # the off-chart label takes this spot
        out.append(f"<text x={sx(t):.1f} y={base + 32} class=tick>{fmt.format(t)}</text>")
    if far_txt:
        out.append(f"<text x={w - pad_r} y={base + 32} class=out>{far_txt}</text>")
    # labels lean away from each other: left curve's to the left, right curve's to the right
    left = min(ARMS, key=lambda a: fits[a][0])
    for arm in ARMS:
        mu, s = fits[arm]
        xs = [lo + (hi - lo) * k / 120 for k in range(121)]
        pts = " ".join(f"{sx(x):.1f},{sy(bell(x, mu, s)):.1f}" for x in xs)
        out.append(
            f'<polygon points="{sx(lo):.1f},{base} {pts} {sx(hi):.1f},{base}" '
            f'fill="{COL[arm]}" fill-opacity=.18 />'
        )
        out.append(f'<polyline points="{pts}" fill=none stroke="{COL[arm]}" stroke-width=2 />')
        out.append(
            f"<line x1={sx(mu):.1f} x2={sx(mu):.1f} y1={base} y2={sy(1):.1f} "
            f'stroke="{COL[arm]}" stroke-dasharray="3 3" />'
        )
        out_dir = -1 if arm == left else 1
        anchor = "end" if arm == left else "start"
        out.append(
            f'<text x={sx(mu) + out_dir * 2:.1f} y={sy(1) - 5:.1f} class=mu '
            f'fill="{COL[arm]}" text-anchor={anchor}>μ = {unit.format(fmt.format(mu))}</text>'
        )
        # σ as a bracket from μ to μ±σ, at the curve's height there (e^-½ of the peak)
        ys = sy(math.exp(-0.5))
        x1, x2 = sx(mu), sx(mu + out_dir * s)
        out.append(
            f'<line x1={x1:.1f} x2={x2:.1f} y1={ys:.1f} y2={ys:.1f} stroke="{COL[arm]}" '
            f'stroke-width=1.5 marker-start="url(#tk)" marker-end="url(#tk)" />'
        )
        label = f"σ = {unit.format(fmt.format(s))}"
        if abs(x2 - x1) >= 5 * len(label):  # fits: under the bracket, inside the curve
            at = f'x={(x1 + x2) / 2:.1f} y={ys + 11:.1f} text-anchor=middle'
        else:  # a narrow curve: beside the bracket, on its outer side
            x = sx(mu + out_dir * 2.4 * s) + out_dir * 3
            at = f"x={x:.1f} y={ys + 3.5:.1f} text-anchor={anchor}"
        out.append(f'<text {at} class=sig fill="{COL[arm]}">{label}</text>')
        y0 = base + (6 if arm == "with" else 14)  # the runs hang under the axis
        for r in cell[arm]:
            x = val(r, key)
            if x > hi:
                continue
            title = f"{LABEL[arm]} #{r['i']}: {fmt.format(x)}"
            out.append(
                f"<line x1={sx(x):.1f} x2={sx(x):.1f} y1={y0 - 4} y2={y0 + 4} "
                f'stroke="{COL[arm]}" stroke-width=2><title>{title}</title></line>'
            )
    out.append("</svg>")
    return "".join(out)


def nice_ticks(lo, hi, n=4):
    span = hi - lo
    step = 10 ** math.floor(math.log10(span / n))
    for m in (1, 2, 2.5, 5, 10):
        if span / (step * m) <= n + 1:
            step *= m
            break
    t = math.ceil(max(lo, 0) / step) * step
    ticks = []
    while t <= hi:
        ticks.append(t)
        t += step
    return ticks


def hbar_chart(rows, w=640, label_w=150, unit="", maxv=None):
    """rows: [(label, value, color, text)] — one horizontal bar each."""
    bh, gap = 20, 8
    h = len(rows) * (bh + gap) + 6
    maxv = maxv or max(v for _, v, _, _ in rows) or 1
    out = [f'<svg viewBox="0 0 {w} {h}" class=chart role=img>']
    for k, (label, v, color, text) in enumerate(rows):
        y = k * (bh + gap) + 3
        bw = max(v, 0) / maxv * (w - label_w - 90)
        out.append(f"<text x={label_w - 8} y={y + 14} class=lbl text-anchor=end>{label}</text>")
        out.append(f'<rect x={label_w} y={y} width={bw:.1f} height={bh} rx=4 fill="{color}" />')
        out.append(f"<text x={label_w + bw + 6:.1f} y={y + 14} class=val>{text}</text>")
    out.append("</svg>")
    return "".join(out)


def stacked_chart(rows, legend, w=640, label_w=150):
    """rows: [(label, [(count, color, name)], total)] — one stacked bar each."""
    bh, gap = 22, 10
    h = len(rows) * (bh + gap) + 6
    out = [f'<svg viewBox="0 0 {w} {h}" class=chart role=img>']
    for k, (label, parts, total) in enumerate(rows):
        y = k * (bh + gap) + 3
        x = label_w
        out.append(f"<text x={label_w - 8} y={y + 15} class=lbl text-anchor=end>{label}</text>")
        for count, color, name in parts:
            if not count:
                continue
            bw = count / total * (w - label_w - 10)
            out.append(
                f'<rect x={x:.1f} y={y} width={bw:.1f} height={bh} fill="{color}">'
                f"<title>{name}: {count}/{total}</title></rect>"
            )
            if bw > 34:
                out.append(
                    f"<text x={x + bw / 2:.1f} y={y + 15} class=inbar>"
                    f"{escape(name)} {count}</text>"
                )
            x += bw
    out.append("</svg>")
    keys = "".join(f'<span><i style="background:{c}"></i>{escape(n)}</span>' for n, c in legend)
    return "".join(out) + f"<div class=legend>{keys}</div>"


ROUTE_COL = {
    "db-cli.py": "var(--with)",
    "psql": "#8e7cc3",
    "docker psql": "#5b8def",
    "none": "var(--mut)",
    "seed file only": "var(--bad)",
}


def page(runs, meta):
    cells = defaultdict(lambda: defaultdict(list))
    for r in runs:
        cells[r["task"]][r["arm"]].append(r)
    tasks = [t for t in TASKS if t in cells]
    med = statistics.median

    def m(t, arm, key):
        return med(val(r, key) for r in cells[t][arm])

    def saved(t, key):
        a, b = m(t, "with", key), m(t, "without", key)
        return (b - a) / b

    # KPI cards
    cards = []
    for num, t in enumerate(tasks, 1):
        ok = {arm: sum(r["ok"] for r in cells[t][arm]) for arm in ARMS}
        n = len(cells[t]["with"])
        warn = " flag" if ok["with"] < ok["without"] else ""
        spec = TASKS[t]
        # the trap line only where some run fell in: otherwise it explains nothing
        fell = any(r["trap"] for arm in ARMS for r in cells[t][arm])
        trap = f'<div class=trap>Trap: {escape(spec["trap"]["name"])}</div>' if fell else ""
        kind = f'<div class=kind>{escape(spec["kind"])}</div>' if spec["kind"] else ""
        secs = f'{m(t, "with", "secs"):.0f}s vs {m(t, "without", "secs"):.0f}s'
        cost = f'{m(t, "with", "cost"):.1f}¢ vs {m(t, "without", "cost"):.1f}¢'
        cards.append(
            f'<div class="card{warn}"><div class=head><div class=num>Task {num}</div><h3>{t}</h3>'
            f'{kind}'
            f'<div class=prompt title="the exact prompt given to claude -p">'
            f'{escape(spec["prompt"])}</div></div>'
            f'<div><div class=big>{saved(t, "secs"):.0%}<small> faster</small>'
            f"<span class=vs title='{VS_TITLE}'>— {secs}</span></div>"
            f'<div class=big>{saved(t, "cost"):.0%}<small> cheaper</small>'
            f"<span class=vs title='{VS_TITLE}'>— {cost}</span></div></div>"
            f'<div><div class=acc>correct: <b>{ok["with"]}/{n}</b> with · '
            f'<b>{ok["without"]}/{n}</b> without</div>{trap}</div></div>'
        )

    # Chapters: what the chart shows first, then one panel per task
    def caption(num, t):
        return f"<figcaption><span class=tnum>Task {num}</span> <b>{t}</b>"

    act = [
        "<h3 class=chapter>Activation"
        "<div class=legend-top><span class=lw>with the skill only</span></div></h3>",
        "<div class=grid3>",
    ]
    for num, t in enumerate(tasks, 1):
        rs = cells[t]["with"]
        loaded = sum(r["skill_tool"] for r in rs)
        dots = "".join(
            f'<i class="run{" on" if r["skill_tool"] else ""}" '
            f'title="run #{r["i"]}: {"" if r["skill_tool"] else "did not "}load the skill'
            f'{", went through db-cli.py" if r["used_cli"] else ""}"></i>'
            for r in sorted(rs, key=lambda r: r["i"])
        )
        # below 100%, say what the other runs did instead
        found = sum(r["used_cli"] and not r["skill_tool"] for r in rs)
        missed = len(rs) - loaded - found
        parts = [f"{found} found db-cli.py by scanning the repo, without loading the skill"] * (
            found > 0
        ) + [f"{missed} never reached db-cli.py"] * (missed > 0)
        why = f"<div class=actnote>The other {'; '.join(parts)}.</div>" if parts else ""
        act.append(
            f"<figure class=act>{caption(num, t)}</figcaption>"
            f"<div class=actbig>{loaded / len(rs):.0%}"
            f"<small> loaded the skill — {loaded}/{len(rs)}</small></div>"
            f"<div class=dots>{dots}</div>{why}</figure>"
        )
    act.append("</div>")
    grid = []
    metrics = METRICS[:2] + [ADDED] if all("ctx_added" in r for r in runs) else METRICS
    for key, label, fmt in metrics:
        title = label[0].upper() + label[1:]
        if key == "cost":  # a price only means something for one model
            title = f"Cost on {model_name(meta.get('model'))} (¢) {cost_formula(meta.get('model'))}"
        grid.append(f"<h3 class=chapter>{title}{LEGEND}</h3><div class=grid3>")
        for num, t in enumerate(tasks, 1):
            # median ± robust σ: the spread of single runs, not a confidence interval
            gain = saved(t, key)  # how much less the skill took, on the medians
            sign = f"−{gain:.0%}" if gain >= 0 else f"+{-gain:.0%}"
            pct = f'<span class="pct{" worse" if gain < 0 else ""}">{sign} {NOUN[key]}:</span> '
            spread = f"<span class=arms>{pct}" + " <span class=vs>vs</span> ".join(
                f'<span style="color:{COL[a]}">'
                f"{UNIT[key].format(fmt.format(mu))} ± {UNIT[key].format(fmt.format(sd))}</span>"
                for a in ("with", "without")
                for mu, sd in [robust_fit([val(r, key) for r in cells[t][a]])]
            ) + "</span>"
            grid.append(
                f"<figure>{caption(num, t)}{spread}</figcaption>"
                f"{gauss_panel(cells[t], key, fmt, UNIT[key])}</figure>"
            )
        grid.append("</div>")

    # correctness
    corr = []
    for t in tasks:
        for arm in ARMS:
            rs = cells[t][arm]
            ok = sum(r["ok"] for r in rs)
            trap = sum(r["trap"] for r in rs)
            parts = [
                (ok, "var(--ok)", "correct"),
                (trap, "var(--bad)", "fell in trap"),
                (len(rs) - ok - trap, "var(--warn)", "wrong"),
            ]
            corr.append((f"{t} · {arm}", parts, len(rs)))
    corr_svg = stacked_chart(
        corr,
        [
            ("correct", "var(--ok)"),
            ("fell in the trap", "var(--bad)"),
            ("wrong / incomplete", "var(--warn)"),
        ],
    )

    # savings
    sav = []
    for key, label in (
        ("secs", "time"),
        ("cost", "cost"),
        ("in_tok", "context tokens"),
        ("out_tok", "output tokens"),
    ):
        for t in tasks:
            s = saved(t, key)
            sav.append((f"{label} · {t}", s * 100, "var(--with)", f"−{s:.0%}"))
    sav_svg = hbar_chart(sav, w=1100, label_w=190, maxv=100)

    # routes
    route_rows, seen = [], {}
    for t in tasks:
        for arm in ARMS:
            c = Counter(r["route"] for r in cells[t][arm])
            for k in c:
                seen[k] = ROUTE_COL.get(k, "var(--mut)")
            parts = [(v, ROUTE_COL.get(k, "var(--mut)"), k) for k, v in c.most_common()]
            route_rows.append((f"{t} · {arm}", parts, len(cells[t][arm])))
    route_svg = stacked_chart(route_rows, list(seen.items()))

    # tables
    head = [
        "task",
        "arm",
        "n",
        "skill loaded",
        "correct",
        "trap",
        "time s (med)",
        "context tok (med)",
        "output tok (med)",
        "cost ¢ (med)",
        "tool calls (med)",
    ]
    body = []
    for t in tasks:
        for arm in ARMS:
            rs = cells[t][arm]
            n = len(rs)
            body.append(
                [
                    t,
                    f'<span class=dot style="background:{COL[arm]}"></span>{arm}',
                    n,
                    f'{sum(r["skill_tool"] for r in rs)}/{n}',
                    f'{sum(r["ok"] for r in rs)}/{n}',
                    f'{sum(r["trap"] for r in rs)}/{n}',
                    f'{m(t, arm, "secs"):.0f}',
                    f'{med(r["in_tok"] for r in rs):,.0f}',
                    f'{med(r["out_tok"] for r in rs):,.0f}',
                    f'{m(t, arm, "cost"):.1f}',
                    f'{med(r["tools"] for r in rs):.0f}',
                ]
            )
    summary = table(head, body)
    every = table(
        ["task", "arm", "#", "verdict", "route", "s", "¢", "tools", "final answer"],
        [
            [
                r["task"],
                r["arm"],
                r["i"],
                verdict(r),
                r["route"],
                f'{r["secs"]:.0f}',
                f'{r["cost"] * 100:.1f}',
                r["tools"],
                f'<div class=ans>{escape(r["answer"])}</div>',
            ]
            for r in sorted(runs, key=lambda r: (r["task"], r["arm"], r["i"]))
        ],
    )
    tpl = (Path(__file__).resolve().parent / "pretty_report.html").read_text()
    findings = []
    for t in tasks:
        w, wo = cells[t]["with"], cells[t]["without"]
        ok_w, ok_wo = sum(r["ok"] for r in w), sum(r["ok"] for r in wo)
        if ok_w >= ok_wo:
            continue
        trapped = [r for r in w if r["trap"]]
        why = f' — {len(trapped)} fell in the trap: <i>{escape(TASKS[t]["trap"]["name"])}</i>'
        sample = f'<blockquote>{escape(trapped[0]["answer"])}</blockquote>' if trapped else ""
        findings.append(
            f"<div class=callout><b>⚠ {t}: faster, but wrong.</b> With the skill "
            f"{ok_w}/{len(w)} correct vs {ok_wo}/{len(wo)} without"
            f'{why if trapped else ""}.{sample}</div>'
        )
    tasks_n, arms_n = len(tasks), len(ARMS)
    # claude-sonnet-5-5 → Claude Sonnet 5.5
    model_html = f"using {model_name(meta.get('model'))}"
    meta_html = (
        f'Claude Code {meta.get("claude_code")}, model <code>{meta.get("model")}</code>, '
        f'repo at <code>{meta.get("commit")}</code>, finished {meta.get("finished")}'
    )
    cost_total = sum(r["cost"] for r in runs)
    tok_total = sum(r["in_tok"] + r["out_tok"] for r in runs)
    cost_html = (
        f"<b>${cost_total:.2f}</b> at API prices for this one pass "
        f"({tok_total / 1e6:.1f}M tokens, ~${cost_total / len(runs):.2f} per run)"
    )
    n_each = len(runs) // (tasks_n * arms_n)
    terms = [  # (value, label, operator after it)
        (tasks_n, "tasks<br>(see below)", "×"),
        (arms_n, "arms<br>(with / without the skill)", "×"),
        (n_each, "runs each<br>(to average out noise)", "="),
        (len(runs), "headless runs<br>(<code>claude -p</code>)", "="),
        (f"${cost_total:.2f}", "total cost<br>(at API prices)", "·"),
        (f'~{meta.get("wall_min")} min', "total time<br>(6 runs at a time)", ""),
    ]
    eq_html = "".join(
        f'<span class="term{" total" if i >= 3 else ""}"><b>{v}</b><small>{label}</small></span>'
        + (f"<span class=op>{op}</span>" if op else "")
        for i, (v, label, op) in enumerate(terms)
    )
    agent_min = sum(r["secs"] for r in runs) / 60
    time_html = (
        f'<b>~{meta.get("wall_min")} min</b> on the clock, 6 runs at a time '
        f"({agent_min:.0f} min of agent time added up, ~{agent_min * 60 / len(runs):.0f} s per run)"
    )
    return (
        tpl.replace("{{EQ}}", eq_html)
        .replace("{{TIME}}", time_html)
        .replace("{{META}}", meta_html)
        .replace("{{MODEL}}", model_html)
        .replace("{{COST}}", cost_html)
        .replace("{{FINDINGS}}", "".join(findings))
        .replace("{{CARDS}}", "".join(cards))
        .replace("{{GAUSS}}", "".join(grid))
        .replace("{{ACTIVATION}}", "".join(act))
        .replace("{{CORRECT}}", corr_svg)
        .replace("{{SAVINGS}}", sav_svg)
        .replace("{{ROUTES}}", route_svg)
        .replace("{{SUMMARY}}", summary)
        .replace("{{EVERY}}", every)
        .replace("{{N}}", str(len(runs)))
    )


def verdict(r):
    if r["ok"]:
        return "<span class=ok>correct</span>"
    return "<span class=bad>trap</span>" if r["trap"] else "<span class=warn>wrong</span>"


def table(head, rows):
    th = "".join(f"<th>{h}</th>" for h in head)
    trs = "".join("<tr>" + "".join(f"<td>{c}</td>" for c in row) + "</tr>" for row in rows)
    return f"<div class=wrap><table><tr>{th}</tr>{trs}</table></div>"


def main():
    src = Path(sys.argv[1])
    out = Path(
        sys.argv[sys.argv.index("--out") + 1]
        if "--out" in sys.argv
        else ".claude/skills/db-cli/eval/db-cli-skill.html"
    )
    commit = sys.argv[sys.argv.index("--commit") + 1] if "--commit" in sys.argv else "HEAD"
    meta, runs = load(src, commit)
    out.parent.mkdir(parents=True, exist_ok=True)
    if src.is_dir():
        data = json.dumps({"meta": meta, "runs": runs}, indent=2, ensure_ascii=False)
        (out.parent / "db-cli-runs.json").write_text(data + "\n")
    out.write_text(page(runs, meta))
    print(f"{len(runs)} runs → {out}")


if __name__ == "__main__":
    main()
