#!/usr/bin/env python3
"""Build and check the Atlas. Usage: atlas.py [build|check|verify]   (stdlib only)"""

import base64, hashlib, json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parents[1]
errors = []


def load(p):
    return json.loads((ROOT / p).read_text())


def git(*a):
    return subprocess.run(["git", "-C", str(REPO), *a], capture_output=True, text=True, check=True).stdout


def err(msg):
    errors.append(msg)


def columns(named, evidence, per=16):
    """A generated reference table: one column per list from the inventory."""
    cols, data = [], []
    for title, items in named:
        for i in range(0, len(items), per):
            cols.append(title if i == 0 else "")
            data.append(items[i : i + per])
    width = 1480 / len(cols)
    rows = [[c[i] if i < len(c) else "" for c in data] for i in range(max(map(len, data)))]
    return dict(evidence=evidence, cols=cols, widths=[width] * len(cols), mono=list(range(len(cols))), rows=rows)


def generated_tables():
    inv = load("model/inventory.json")
    base = lambda k: [x.split("/")[-1] for x in inv[k]]
    envs = [
        n
        for n in dict.fromkeys(inv["settings_env"] + inv["other_env_read"] + inv["env_names_in_config_files"])
        if n.startswith(("ROOMSERVICE_", "SWITCH_", "N8N_", "HUD_", "LIGHTS_", "PLAYWRIGHT_")) or n.endswith("_PORT")
    ]
    return {
        "inv_env": columns([("Settings and variables, names only", envs)], ["roomservice/contracts/config.py", ".env.example"], 9),
        "inv_surface": columns(
            [
                ("Switch operations", list(inv["switch_ops_called"])),
                ("Agent endpoints", inv["switch_agent_endpoints"]),
                ("Screen routes", inv["http_routes"]),
                ("Scheduled jobs", inv["scheduled_jobs"]),
            ],
            ["roomservice/switch/http.py", "roomservice/hud/server.py", "roomservice/scheduler.py"],
        ),
        "inv_build": columns(
            [("Python libraries", inv["python_dependencies"]), ("Outside hosts named", [h for h in inv["external_hosts"] if h != "www.w3.org"]), ("Workflow steps", inv["n8n_nodes"])],
            ["pyproject.toml", "n8n/life.workflow.json"],
        ),
        "inv_work": columns(
            [("Scripts", base("scripts")), ("Agent instructions", base("agent_instructions")), ("CI", base("ci_workflows")), ("Tickets in history", inv["tickets_in_history"])],
            ["scripts/bootstrap.sh", ".github/workflows/ci.yml"],
            17,
        ),
    }


def model():
    elements, relations = load("model/elements.json"), load("model/relations.json")
    more = load("model/more.json")
    for name, target, extra in (("element", elements, more["elements"]), ("relation", relations, more["relations"])):
        for k in set(target) & set(extra):
            err(f"duplicate {name} id {k}")
        target.update(extra)
    views = load("views/plates.json")
    tables = load("model/tables.json")
    tables.update(generated_tables())
    return dict(elements=elements, relations=relations, flows=load("model/flows.json"), tables=tables, stories=load("stories/stories.json"), **views)


def evidence_files(m):
    files = {v[0] for e in m["elements"].values() for v in e.get("evidence", [])}
    files |= {f for t in m["tables"].values() for f in t["evidence"]}
    files |= {f for fl in m["flows"].values() for s in fl["steps"] for f in s.get("files", [])}
    return sorted(files)


def digest(f):
    return hashlib.sha256((REPO / f).read_bytes()).hexdigest()[:16]


def validate(m):
    els, rels = m["elements"], m["relations"]
    for i, e in els.items():
        for key in ("name", "kind", "status"):
            if not e.get(key):
                err(f"element {i}: missing {key}")
        if e.get("kind") not in ("person",) and not e.get("evidence"):
            err(f"element {i}: missing evidence")
        for v in e.get("evidence", []):
            p = REPO / v[0]
            if not p.exists():
                err(f"element {i}: evidence file not found: {v[0]}")
            elif len(v) > 1 and p.is_file() and v[1] not in p.read_text(errors="ignore"):
                err(f"element {i}: symbol {v[1]!r} not in {v[0]}")
        for n in e.get("needs", []) + e.get("risks", []):
            if n not in els:
                err(f"element {i}: unknown reference {n}")
        if e.get("dive") and e["dive"] not in {p["id"] for p in m["plates"]}:
            err(f"element {i}: dive to unknown plate {e['dive']}")
    for i, r in rels.items():
        for end in (r["from"], r["to"]):
            if end not in els:
                err(f"relation {i}: unknown element {end}")
    for f in evidence_files(m):
        if not (REPO / f).exists():
            err(f"evidence file not found: {f}")
    for k, fl in m["flows"].items():
        for p in fl["participants"]:
            if p not in els:
                err(f"flow {k}: unknown participant {p}")
        for s in fl["steps"]:
            if s["from"] not in fl["participants"] or s["to"] not in fl["participants"]:
                err(f"flow {k}: step {s['label']!r} names a non-participant")
    plates = {}
    for p in m["plates"]:
        ids = set()
        for n in p.get("nodes", []):
            ids.add(n[0])
            if n[0] not in els:
                err(f"plate {p['id']}: unknown element {n[0]}")
        for e in p.get("edges", []):
            r = rels.get(e[0])
            if not r:
                err(f"plate {p['id']}: unknown relation {e[0]}")
                continue
            ids.add(e[0])
            if r["from"] not in ids or r["to"] not in ids:
                err(f"plate {p['id']}: relation {e[0]} has an end that is not on the plate")
        for panel in p.get("panels", []):
            ids |= {ln["id"] for ln in panel["lines"] if ln.get("id")}
        if p["type"] == "seq":
            fl = m["flows"].get(p["flow"])
            if not fl:
                err(f"plate {p['id']}: unknown flow")
                continue
            ids |= set(fl["participants"]) | {f"{p['flow']}.{i}" for i in range(len(fl["steps"]))}
        if p["type"] == "matrix" and p["table"] not in m["tables"]:
            err(f"plate {p['id']}: unknown table")
        if p["type"] == "heat":
            ids |= {q[0] for q in p["items"]}
        plates[p["id"]] = ids
    for st in m["stories"]:
        for n, s in enumerate(st["steps"]):
            where = f"story {st['id']} step {n}"
            if len(s["caption"].split()) > 25:
                err(f"{where}: caption over 25 words")
            if "chapter" in s:
                continue
            if s["view"] not in plates:
                err(f"{where}: unknown plate {s['view']}")
                continue
            refs = s.get("focus", []) + s.get("reveal", []) + s.get("edges", []) + [q["edge"] for q in s.get("packets", [])]
            for x in refs:
                if x not in plates[s["view"]]:
                    err(f"{where}: {x} is not on plate {s['view']}")
            if s.get("down") and s["down"] not in els:
                err(f"{where}: unknown element {s['down']}")


def generated(commit):
    modules = []
    tests = [p.read_text() for p in (REPO / "tests").rglob("test_*.py")]
    for p in sorted((REPO / "roomservice").rglob("*.py")):
        dotted = ".".join(p.relative_to(REPO).with_suffix("").parts)
        parent, _, leaf = dotted.rpartition(".")
        hits = sum(1 for t in tests if re.search(rf"{re.escape(dotted)}\b|from {re.escape(parent)} import [^\n]*\b{leaf}\b", t))
        modules.append([str(p.relative_to(REPO / "roomservice")), len(p.read_text().splitlines()), hits])
    modules.sort(key=lambda r: -r[1])
    authors, commits = [], []
    for line in git("log", "--reverse", "--format=%at\t%an", commit).splitlines():
        t, a = line.split("\t")
        if a not in authors:
            authors.append(a)
        commits.append([int(t), authors.index(a)])
    born, t = [], 0
    for line in git("log", "--reverse", "--diff-filter=A", "--name-only", "--format=@%at", commit).splitlines():
        if line.startswith("@"):
            t = int(line[1:])
        elif line.startswith("roomservice/") and line.endswith((".py", ".js")) and not line.endswith("__init__.py"):
            born.append([t, line.replace("roomservice/", "")])
    return dict(modules=modules, commits=commits, born=born, authors=authors)


def stale(m, verified):
    changed = {f for f, h in verified["hashes"].items() if not (REPO / f).exists() or digest(f) != h}
    changed |= set(evidence_files(m)) - set(verified["hashes"])
    out = {}
    for p in m["plates"]:
        ids = [n[0] for n in p.get("nodes", [])] + [q[0] for q in p.get("items", [])]
        if p["type"] == "seq":
            ids += m["flows"][p["flow"]]["participants"]
        n = sum(1 for i in ids if any(v[0] in changed for v in m["elements"][i].get("evidence", [])))
        if p["type"] == "matrix":
            n += sum(1 for f in m["tables"][p["table"]]["evidence"] if f in changed)
        if n:
            out[p["id"]] = n
    return out


INTERNAL = re.compile(r"roomservice/|\.py\b|\.env\b|agents\.json|127\.0\.0\.1|localhost|\bF\d+\b|:\d{4}\b")


def shareable(m, data):
    """Only plates marked share, plain words only."""
    plates = [json.loads(json.dumps(p)) for p in m["plates"] if p.get("share")]
    ids = {p["id"] for p in plates}
    used_el, used_rel, used_flow, used_table = set(), set(), set(), set()
    for p in plates:
        p.pop("legend", None)
        used_el |= {n[0] for n in p.get("nodes", [])}
        used_rel |= {e[0] for e in p.get("edges", [])}
        for e in p.get("edges", []):
            opts = e[2] if len(e) > 2 else {}
            if opts.get("label"):
                opts["label"] = ""
        for panel in p.get("panels", []):
            panel["lines"] = [ln for ln in panel["lines"] if not INTERNAL.search(ln["text"])]
        if p["type"] == "seq":
            used_flow.add(p["flow"])
            used_el |= set(m["flows"][p["flow"]]["participants"])
        if p["type"] == "matrix":
            used_table.add(p["table"])
    els = {}
    for i in sorted(used_el):
        e = m["elements"][i]
        els[i] = {k: e[k] for k in ("kind", "status", "plain", "needs", "short") if k in e}
        els[i]["name"] = e.get("plain_name", e["name"])
        if e.get("dive") in ids:
            els[i]["dive"] = e["dive"]
        if "needs" in els[i]:
            els[i]["needs"] = [n for n in els[i]["needs"] if n in used_el]
    rels = {i: {"from": r["from"], "to": r["to"], "mode": r.get("mode", "request"), "carries": r.get("plain", "")} for i, r in m["relations"].items() if i in used_rel}
    flows = {
        k: {
            "title": f["title"],
            "participants": f["participants"],
            "frames": f.get("frames", []),
            "steps": [{"from": s["from"], "to": s["to"], "type": s.get("type", "request"), "label": s["plain"], "plain": s["plain"]} for s in f["steps"]],
        }
        for k, f in m["flows"].items()
        if k in used_flow
    }
    tables = {k: {kk: v for kk, v in m["tables"][k].items() if kk != "evidence"} for k in sorted(used_table)}
    stories = []
    for st in m["stories"]:
        steps = [
            {k: v for k, v in s.items() if k != "notes"} for s in st["steps"] if "chapter" in s or (s["view"] in ids and not INTERNAL.search(s["caption"]) and s.get("down", None) in (None, *used_el))
        ]
        steps = [s for n, s in enumerate(steps) if "chapter" not in s or (n + 1 < len(steps) and "chapter" not in steps[n + 1])]
        if len(steps) > 3:
            stories.append({**st, "steps": steps})
    floors = [{**f, "items": [i for i in f["items"] if i[0] in els]} for f in m["floors"]]
    districts = [d for d in m["districts"] if any(p["district"] == d["id"] for p in plates)]
    return dict(
        data,
        elements=els,
        relations=rels,
        flows=flows,
        tables=tables,
        stories=stories,
        plates=plates,
        districts=districts,
        floors=floors,
        risers=[r for r in m["risers"] if r[0] in els and r[1] in els],
        generated={},
        meta=dict(data["meta"], stale={}, commit="(not shown)"),
    )


def fonts():
    css = []
    for fam, slug, weights in (("Cormorant Garamond", "cormorant-garamond", (500, 600)), ("Hanken Grotesk", "hanken-grotesk", (400, 500, 600)), ("IBM Plex Mono", "ibm-plex-mono", (400,))):
        for w in weights:
            b = base64.b64encode((ROOT / f"fonts/{slug}-latin-{w}-normal.woff2").read_bytes()).decode()
            css.append(f"@font-face{{font-family:'{fam}';font-weight:{w};font-display:block;src:url(data:font/woff2;base64,{b}) format('woff2')}}")
    return "\n".join(css)


EMOJI = re.compile("(?:\u26a1|\u26a0|\u2705|\u26d4|\U0001f510|\U0001f4f8|\U0001faf1|\U0001f5d3|\u2753|\u23f3|\u231b|\U0001f6d1)\ufe0f? ?")


def page(data):
    html = (ROOT / "src/page.html").read_text()
    small = f"Checked against the code on {data['meta']['date']}." + (" Some evidence has changed since." if data["meta"]["stale"] else "")
    parts = {
        "/*FONTS*/": fonts(),
        "/*CSS*/": (ROOT / "src/tokens.css").read_text() + (ROOT / "src/atlas.css").read_text(),
        "/*SMALL*/": small,
        "/*DATA*/": EMOJI.sub("", json.dumps(data, ensure_ascii=False, separators=(",", ":"))).replace("</", "<\\/"),
        "/*JS*/": (ROOT / "src/atlas.js").read_text(),
    }
    return re.sub("|".join(map(re.escape, parts)), lambda x: parts[x.group(0)], html)


def tested(m, modules):
    """Tests lens: an element is tested when a test file imports one of its evidence modules."""
    hits = {f"roomservice/{n}": t for n, _, t in modules}
    for e in m["elements"].values():
        found = [hits[v[0]] for v in e.get("evidence", []) if v[0] in hits]
        if found:
            e["tests"] = "tested" if any(found) else "no tests"


def covered(m):
    """Every inventory item must appear in at least one view."""
    inv = load("model/inventory.json")
    on = {n[0] for p in m["plates"] for n in p.get("nodes", [])}
    shown = [m["plates"], m["flows"], m["tables"], m["stories"], [m["elements"][i] for i in on], m["relations"]]
    text = json.dumps(shown, ensure_ascii=False).lower()
    alias = {"freeze": "pause", "unfreeze": "unpause"}
    missing = {}
    for key, items in inv.items():
        if key in ("tests", "modules"):
            continue  # shown as generated bars and the tests table
        for item in items:
            name = str(item).split("/")[-1] if key in ("templates", "agent_instructions", "scripts", "ci_workflows") else str(item)
            if item == "www.w3.org":
                continue  # an XML namespace, not a host anything calls
            if key == "env_names_in_config_files" and not item.startswith(("ROOMSERVICE_", "SWITCH_", "N8N_", "HUD_", "LIGHTS_")) and not item.endswith("_PORT"):
                continue  # a shell script's local variable, not a setting
            forms = {name.lower(), alias.get(name, name).lower()}
            if not any(f in text for f in forms):
                missing.setdefault(key, []).append(name)
    return missing


def outputs(m):
    verified = load("model/verified.json")
    data = dict(m, generated=generated(verified["commit"]), meta=dict(commit=verified["commit"], date=verified["date"], dwell=m["dwell"], stale=stale(m, verified)))
    tested(m, data["generated"]["modules"])
    share = shareable(m, data)
    blob = json.dumps({k: share[k] for k in ("elements", "relations", "flows", "tables", "stories", "plates")}, ensure_ascii=False)
    for hit in sorted(set(INTERNAL.findall(blob))):
        err(f"shareable build contains internal text: {hit!r}")
    return {"index.html": page(data), "shareable.html": page(share)}


def main(cmd):
    m = model()
    validate(m)
    if not errors and cmd == "verify":
        import datetime

        v = dict(commit=git("rev-parse", "--short", "HEAD").strip(), date=datetime.date.today().isoformat(), hashes={f: digest(f) for f in evidence_files(m) if (REPO / f).is_file()})
        (ROOT / "model/verified.json").write_text(json.dumps(v, indent=1) + "\n")
        print(f"verified {len(v['hashes'])} evidence files at {v['commit']}")
    out = {} if errors else outputs(m)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        sys.exit(1)
    if cmd == "coverage":
        missing = covered(m)
        for k, v in missing.items():
            print(f"{k}: {v}")
        sys.exit(bool(missing))
    if cmd == "check":
        if covered(m):
            sys.exit(f"inventory items on no view: {covered(m)}")
        old = [n for n, h in out.items() if not (ROOT / n).exists() or (ROOT / n).read_text() != h]
        if old:
            sys.exit(f"stale generated views: {', '.join(old)}; run atlas.py build")
        print("ok")
        return
    for n, h in out.items():
        (ROOT / n).write_text(h)
        print(f"{n}: {len(h) // 1024} KB")
    changed = stale(m, load("model/verified.json"))
    if changed:
        print("evidence changed since verified:", changed)


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "build")
