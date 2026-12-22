# RoomService: audit

Verified against `main` at `2f47f96`. Evidence is file and symbol. The machine-made list of commands,
verbs, routes, events, environment names, hosts and dependencies is `model/inventory.json`
(`python3 tools/inventory.py`).

## The product, in plain words
RoomService lets one person run their desk from a chat. They say a sentence on a phone; a program on
their Mac (the **Computer**) opens the project, starts it, and reports back with a receipt. Three AI
agents plan, build and research in a room made for that task. Anything risky waits for a four-letter
code that only the paired owner can answer. If the Mac goes quiet, a second machine takes over.

**Users:** one owner (the paired person). No accounts of its own, no database, no hosted service.

## Lives outside this repository
Switch server, Switch Console, Mattermost, Telegram, the Console-run agents' runtime, n8n, Google
Calendar and Gmail, the language models. The repo holds only our side of each boundary. Their inner
behaviour is **not** verified here; diagrams show only what our code sends and receives, or what
`SPEC.md` says about them (marked *from spec*).

## Components (all Built unless said)
| Component | What it does | Evidence |
|---|---|---|
| CLI (9 commands) | register, pair, up, backup, hud, say, doctor, spike, build-templates | `roomservice/cli.py` |
| DeskAgent | parse, allowlist, approve, execute, receipt; serial queue; rate limit; pause; lease | `agents/desk.py:DeskAgent` |
| BackupAgent | same desk; polls every 5 s and takes `hands` | `agents/backup.py` |
| LifeAgent | forwards asks to n8n; morning brief | `agents/life.py` |
| BaseProtocolAgent | dedupe, self-filter, reply, upload, typing | `agents/base.py` |
| Switch HTTP client | bearer auth, retries 0.3/1/2 s on network and 5xx | `switch/http.py` |
| RoomConnection / RoomWatcher | one WebSocket per room, cursor resume, 3 s poll, cap 30 | `switch/connection.py`, `switch/rooms.py` |
| Grammar | 24 verbs, aliases, max 5 commands | `desk/grammar.py` |
| Allowlist | app keys, script keys, https or localhost URLs | `desk/allowlist.py` |
| Actions | verb execution, boot sequence | `desk/actions.py` |
| Project discovery | open any folder under `ROOMSERVICE_PROJECTS_DIR`; starts its dev server | `desk/discover.py` |
| Approved shell | `bash -lc`, one line, 300 chars, 120 s, killed by pause | `desk/execcmd.py` |
| Approvals | 4-character code, 300 s, owner only, memory only | `desk/approvals.py` |
| Ignition | wake phrase in the main chat boots, 60 s cooldown | `desk/ignition.py` |
| State | active task, wrap file, resume | `desk/state.py` |
| OS adapters | macOS, Windows, Linux, dry run | `desk/os/` |
| Relay | mirrors task rooms to the main chat; builder approval relay | `relay.py` |
| Bus and HUD server | 14 event types; FastAPI on 127.0.0.1 | `bus.py`, `hud/server.py`, `hud/static/` |
| Scheduler | morning-brief, wrap-nudge | `scheduler.py` |
| Store, log | atomic JSON, mode 600 for secrets; redaction | `store.py`, `log.py` |
| Switch content | 2 room templates, 5 instruction files | `switch/` |
| n8n workflow | 10 nodes; Claude model; 2 calendar and 2 mail tools, no send | `n8n/life.workflow.json` |
| Demo app "Volt" | small Vite page the demo edits | `demo/volt/` |

## Stored data (files under `~/.roomservice`, no database)
`agents.json` (agent keys, 600), `owners.json` (paired senders, 600), `pairing.json` (code, 600, deleted on first use),
`cursors.json` (per room position), `state/active.json`, `state/<slug>.json`, `shots/*.png`,
`logs/runtime.jsonl`. In memory only: open approvals, work queue, what was opened, booted projects.
Nothing deletes shots, logs or state files (no retention code anywhere).

## Interfaces
HUD: `GET /`, `GET /api/state`, `GET /shots/{file}`, `POST /api/freeze`, `WS /ws`, `/static`.
Switch: `GET /health`, `POST /agents`, `GET /agents/{id}/ops`, `POST .../ops/{name}`, `POST .../message`,
`POST .../rooms/{room}/media`, `POST .../typing`, `POST .../leases/renew`, `WS .../connection/ws`.
Ops used: `list_rooms`, `connect_to_room`, `post_message`, `read_context`, `list_participants`,
`list_roles`, `assume_role`, `release_role`. n8n: `POST /webhook/roomservice-life`.

## Findings (read from code unless marked; none reproduced against a live server)
| # | Severity | Finding | Evidence |
|---|---|---|---|
| F1 | FIXED 2026-12-22 (pull request 37) | `boot <folder>`, `task` and `resume` run `npm install` and the folder's dev script **without approval**. The Builder writes those files and may command the Computer. README says anything else needs a code. | `desk/actions.py:_start_dev`, `agents/desk.py:OWNER_ONLY` |
| F2 | FIXED 2026-12-22 (pull request 37) | A pairing code stays usable after the first pairing until its 10 minutes end. Anyone non-agent who reads it in the main chat can pair as owner, if Switch delivers their message. | `agents/desk.py:_pair` (no unlink on success), DECISIONS RS-07 |
| F3 | Medium | Only `ok`, `no`, pause, unpause, `exec` check ownership in our code. Everything else relies on Switch's addressing setting, which `register` no longer sets (server default). | `agents/desk.py:_dispatch`, `cli.py:_register_all` |
| F4 | Medium, inferred | Relay and agent detection match sender names (`concierge`, `builder`…). README asks the owner to rename display names to Planner, Builder, Computer… If Switch sends display names, plan mirroring and `desk-*` filtering stop. Unconfirmed: what `sender_name` carries. | `agents/base.py:resolve_agent_key`, `relay.py:_observe`, `relay.py:is_machine_message` |
| F5 | FIXED 2026-12-22 (pull request 37) | n8n is published on all network interfaces (`5678:5678`), image `latest`, secure cookie off. | `infra/docker-compose.n8n.yml` |
| F6 | Medium, inferred | Unread mail text reaches a model that can create calendar events and drafts. No filter between. | `n8n/life.workflow.json` |
| F7 | Medium | Dev servers started for discovered projects are never stopped. | `desk/actions.py:bg_procs` |
| F8 | Low | An approved `exec` posts the last 15 output lines to chat, unredacted. | `desk/actions.py:_v_exec` |
| F9 | Low, inferred | `GET /api/state` and `/shots` check neither Host nor Origin (DNS rebinding could read them). `/ws` and `/api/freeze` do check. | `hud/server.py` |
| F10 | Low | `N8N_LIFE_TOKEN` defaults to `change-me`. | `contracts/config.py:Settings` |
| F11 | Low | Open approvals and the queue are lost on restart. | `desk/approvals.py`, `agents/desk.py` |
| F12 | Low | The HUD loads fonts from Google; offline it falls back. | `hud/static/index.html` |
| F13 | Low | No backup of `~/.roomservice`, no alerting, no metrics beyond the log file. | no such code |

**Verified strengths:** every subprocess except approved `exec` uses an argument list; `commit`, `push`,
`close all`, confirm scripts and `exec` wait for a code; agents cannot approve or pair; no force push
anywhere; secrets redacted from logs; atomic writes.

## Documents against code
| Document says | Code does |
|---|---|
| README: anything off the allowlist needs `exec` and a code | discovery runs project scripts without one (F1) |
| SPEC §17: no shell from chat | one documented exception, `exec` (DECISIONS RS-07) |
| SPEC §16.2: orb layout HUD | live network map (DECISIONS RS-08) |
| SPEC: Concierge, hands, mission | display words Planner, Computer, task (DECISIONS RS-04) |
| `docs/blog.md` | still has a video placeholder and screenshot to-dos |
| VOICE_LOG: 30 real rows wanted | 12 example rows |

## Measured, not by this audit (from DECISIONS.md)
Boot 7.5 s on the real setup; one-Mac handover 8.2 s; builder approval relay (A8) not demonstrable
because Builder runs with permissions bypassed; spike S0 (second machine) not run.

## Tests
`uv run pytest -m "not live"`: 514 passed, 1 skipped (this audit). `tests/live` is empty.
CI: ruff and tests on pull requests and main; PR title check. No release or deployment pipeline.

## Status
Built: the desk, relay, HUD, templates, scripts, n8n workflow file. Partial: Assistant (workflow
needs manual credentials), second-machine handover (only tried on one Mac), Linux and Windows
adapters (tested by mocks only). Planned: submission items in SPEC §26. Proposed: the fixes above.

## Open questions
1. Does Switch's `sender_name` carry the agent name or the display name? (decides F4)
2. Does Switch refuse a stranger's `@computer` message before delivery under the default? (F2, F3)
3. Was the hackathon submission completed? Nothing in the repo says.

## Added during review

- **Doc contradiction:** `README.md` "Safety" says "Anyone else is refused". In code only the owner-only verbs
  (`ok`, `no`, `freeze`, `unfreeze`, `exec`) check the sender (`roomservice/agents/desk.py`, `_dispatch`); for
  other commands the Atlas draws Switch addressing as the only gate (finding F3). Not verified by running it.

## Product bugs found by the truth review (not fixed; product code is untouched)

- FIXED (pull request 37): `wrap` now keeps what was opened, so a following `close all` works. Was: closes 0 apps.
- FIXED (pull request 37): `/api/freeze` needs the HUD's own Origin. A local program can still send that header.
- Reported by the reviewer, not re-checked: an approved commit or push picks its folder when it runs, not when approved;
  the pairing failure counter is not reset after a code is burned.
