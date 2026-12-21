# Diagram checklist

E = essential, S = supporting, skip = not drawn (reason). Plate ids are in `[brackets]`.

## Product
- One-page overview: E `[overview]`
- People and use cases: E `[people]`
- User journey with friction: E `[journey]`
- Information architecture / screens: E `[screens]` (Control Room, phone, terminal)
- Command tree and public interface: E `[commands]`, `[verbs]`
- Feature map with status: E `[features]`
- Requirement traceability: S `[trace]` (SPEC acceptance to component)
- Empty, error, offline states: S `[states-ui]`

## High level
- System landscape: skip (one system; context covers its neighbours)
- C4 context: E `[context]` · C4 containers: E `[containers]`
- One-page HLD with main paths: E `[hld]` · Deployment: E `[deploy]`

## Low level
- Components: E `[desk]`, `[link]` (Switch client), `[hudparts]`
- Layering rules: S `[layers]`
- Domain model: E `[domain]` · Class diagram: S `[classes]`
- Business rules: E `[decide]` (command decision flow), `[resolve]` (project lookup)
- State machines: E `[sm-approval]`, `[sm-task]`, `[sm-hands]`, `[sm-conn]`, `[sm-desk]`
- Client state: S in `[hudparts]` (HUD keeps a snapshot); no other client
- Dependencies: S `[deps]`

## Behaviour
- Sequences: E `[seq-wake]`, `[seq-task]`, `[seq-shot]`, `[seq-commit]`, `[seq-exec]`,
  `[seq-relay]`, `[seq-pair]`, `[seq-handoff]`, `[seq-wrap]`, `[seq-life]`, `[seq-connect]`
- Sign up, sign in, token refresh, upload, payment, deletion: skip except pairing (`[seq-pair]`),
  agent registration (`[seq-pair]` note) and screenshot upload (`[seq-shot]`): none of the others exist
- Swimlanes: E `[swim]` · Jobs and events: S `[events]` · Errors, retries, timeouts: E `[failures]`

## Data
- ER: E `[er]` (JSON files; there is no database)
- Data flow level 0 and 1 with trust zones: E `[dfd0]`, `[dfd1]`
- Lifecycle, retention, classification: E `[datamap]`
- Search, migrations, caching, import/export: skip (none exist; the 30 s participant cache is noted)

## API and integrations
- API surface and endpoints: E `[api]` · Integrations with down behaviour: E `[integrations]`
- Realtime: E in `[sm-conn]`, `[seq-connect]` · Webhooks: E in `[api]`

## Security
- Authentication and identity: E `[identity]` · Role by action: E `[rights]`
- Threat model: E `[threats]` · Risk heatmap: E `[risk]` · Secrets: E `[secrets]`
- Abuse and rate limits: E in `[decide]`, `[threats]`

## Operations
- Environments and setup: E `[setup]` · Network: E `[network]`
- CI/CD: E `[ci]` (no release or rollback pipeline: drawn as the gap)
- Observability: S `[observe]` · Backup and recovery: E gap shown in `[spof]`
- Scaling, bottlenecks, single points of failure, cost: E `[spof]`

## Quality and team
- Tests and coverage: E `[tests]` · Targets: S in `[trace]` (only recorded numbers)
- Accessibility, localization: skip (HUD has ARIA labels only; one language; no targets set)
- Design system: skip (the product has one stylesheet; its tokens are noted in SIGNATURE.md)
- Repo map and ownership: E `[repo]` · Roadmap: S `[roadmap]` · Key decisions: E `[decisions]`
- Build history: S `[timelapse]`

## If present
- AI calls, agents, guardrails: E `[ai]` · Admin tools: covered by `doctor` in `[commands]`
- Billing, analytics, feature flags beyond two env switches, offline sync, multi-tenancy: skip (absent)
- Hardware: S lights webhook, in `[context]`
