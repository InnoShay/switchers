#!/usr/bin/env python3
"""List what the product contains, straight from code and config (no hand-written facts).

Run from anywhere:  python3 docs/diagrams/tools/inventory.py
Writes docs/diagrams/model/inventory.json. Standard library only.
Environment variable NAMES are listed; values are never read.
"""

from __future__ import annotations

import ast
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "docs/diagrams/model/inventory.json"


def files(*globs: str) -> list[Path]:
    tracked = subprocess.run(
        ["git", "-C", str(ROOT), "ls-files", "--", *globs],
        capture_output=True, text=True, check=True,
    ).stdout.split()  # fmt: skip
    return sorted(ROOT / f for f in tracked if not f.startswith("docs/diagrams/"))


def rel(p: Path) -> str:
    return str(p.relative_to(ROOT))


def tree(p: Path) -> ast.Module:
    return ast.parse(p.read_text())


def const(path: str, name: str):
    """Literal value of a module-level assignment (unwraps frozenset(...))."""
    for node in tree(ROOT / path).body:
        target = node.targets[0] if isinstance(node, ast.Assign) else getattr(node, "target", None)
        if getattr(target, "id", None) == name:
            value = node.value
            if isinstance(value, ast.Call):
                value = value.args[0]
            return ast.literal_eval(value)
    raise KeyError(f"{path}:{name}")


def collect() -> dict:
    py = files("roomservice/*.py", "roomservice/**/*.py")
    src = {rel(p): p.read_text() for p in py}

    routes, commands, ops, jobs, events, modules = [], [], {}, [], [], {}
    for p in py:
        name = rel(p)
        modules[name] = len(src[name].splitlines())
        for node in ast.walk(tree(p)):
            if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef)):
                for d in node.decorator_list:
                    if not (isinstance(d, ast.Call) and isinstance(d.func, ast.Attribute)):
                        continue
                    owner = getattr(d.func.value, "id", "")
                    if owner == "app" and d.func.attr in ("get", "post", "websocket"):
                        routes.append(f"{d.func.attr.upper()} {d.args[0].value}")
                    elif owner == "app" and d.func.attr == "command":
                        commands.append(d.args[0].value if d.args else node.name)
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute):
                a = node.args
                if node.func.attr == "op" and a and isinstance(a[0], ast.Constant):
                    ops.setdefault(a[0].value, set()).add(name)
                if node.func.attr == "add_job":
                    jobs += [k.value.value for k in node.keywords if k.arg == "id"]
    routes.append("MOUNT /static")

    for node in tree(ROOT / "roomservice/contracts/events.py").body:
        if isinstance(node, ast.ClassDef):
            for item in node.body:
                if isinstance(item, ast.AnnAssign) and getattr(item.target, "id", "") == "type":
                    events.append(item.value.value)

    settings = []
    for node in tree(ROOT / "roomservice/contracts/config.py").body:
        if isinstance(node, ast.ClassDef) and node.name == "Settings":
            settings = [
                i.target.id.upper() for i in node.body
                if isinstance(i, ast.AnnAssign) and i.target.id != "model_config"
            ]  # fmt: skip

    env_direct = set()
    for text in src.values():
        env_direct |= set(re.findall(r'environ(?:\.get)?[\[(]\s*"([A-Z][A-Z0-9_]+)"', text))
    env_direct.add(const("roomservice/desk/discover.py", "ENV_VAR"))

    env_files = set()
    for p in files(".env.example", "infra/*.yml", "scripts/*.sh", "scripts/*.ps1"):
        text = p.read_text()
        env_files |= set(re.findall(r"^([A-Z][A-Z0-9_]{3,})=", text, re.M))
        env_files |= set(re.findall(r"\$\{(N8N_[A-Z_]+|SWITCH_[A-Z_]+)", text))

    hosts = set()
    skip = files("*package-lock.json", "uv.lock")
    for p in files("roomservice", "scripts", "config", "infra", "n8n", "switch", ".env.example"):
        if p in skip or p.suffix in {".png", ".md"}:
            continue
        hosts |= set(re.findall(r"https?://([A-Za-z0-9._-]+\.[A-Za-z]{2,}|localhost|127\.0\.0\.1)", p.read_text(errors="ignore")))

    pyproject = (ROOT / "pyproject.toml").read_text()
    deps_block = pyproject.split("dependencies = [", 1)[1].split("]\n", 1)[0]
    deps = [re.split(r"[<>=\[]", d)[0] for d in re.findall(r'"([^"]+)"', deps_block)]

    n8n = json.loads((ROOT / "n8n/life.workflow.json").read_text())
    switch_http = sorted(set(re.findall(r'_agent_path\(f?"(/[^"]*)"\)', src["roomservice/switch/http.py"])))

    tests = {}
    for p in files("tests/*.py", "tests/**/*.py"):
        n = len(re.findall(r"^\s*(?:async )?def test_", p.read_text(), re.M))
        if n:
            tests[rel(p)] = n

    log = subprocess.run(["git", "-C", str(ROOT), "log", "--format=%s"], capture_output=True, text=True, check=True).stdout.splitlines()

    return {
        "cli_commands": sorted(commands),
        "chat_verbs": sorted(const("roomservice/desk/grammar.py", "VERBS")),
        "owner_only_verbs": sorted(const("roomservice/agents/desk.py", "OWNER_ONLY")),
        "http_routes": sorted(routes),
        "hud_events": events,
        "switch_ops_called": {k: sorted(v) for k, v in sorted(ops.items())},
        "switch_agent_endpoints": switch_http,
        "scheduled_jobs": jobs,
        "settings_env": settings,
        "other_env_read": sorted(env_direct - set(settings)),
        "env_names_in_config_files": sorted(env_files),
        "external_hosts": sorted(hosts),
        "python_dependencies": deps,
        "n8n_nodes": [n["name"] for n in n8n["nodes"]],
        "templates": [rel(p) for p in files("switch/templates/*.yaml")],
        "agent_instructions": [rel(p) for p in files("switch/instructions/*.md")],
        "scripts": [rel(p) for p in files("scripts/*")],
        "ci_workflows": [rel(p) for p in files(".github/workflows/*")],
        "tickets_in_history": sorted({m for s in log for m in re.findall(r"RS-\d\d", s)}),
        "tests": tests,
        "modules": modules,
    }


if __name__ == "__main__":
    OUT.parent.mkdir(parents=True, exist_ok=True)
    data = collect()
    OUT.write_text(json.dumps(data, indent=1) + "\n")
    for key, value in data.items():
        print(f"{key}: {len(value)}")
