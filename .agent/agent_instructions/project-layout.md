# Project Layout & Documentation Ownership — TongueBlock

> **Scope:** folder skeleton and the single owner of each fact.
> **Owner:** engineering reference (`.agent/`).
> **Does not repeat:** the operational rules ([`../../AGENTS.md`](../../AGENTS.md)), the architecture map
> ([`../README.md`](../README.md)), the build pipeline ([`../03-build-pipeline.md`](../03-build-pipeline.md)),
> the release sequence ([`../../00-Development/00-After-Work-Steps.md`](../../00-Development/00-After-Work-Steps.md)).
> **Last verified:** 2026-12-28 (`v2026.12.2801`).

This is the **CONTRACT** layer of the guide set: it says where a document belongs and who owns each
fact. Every other guide links here instead of restating placement rules.

---

## 1. Skeleton (as it exists today)

```text
TongueBlock/
├── AGENTS.md                     # RULEBOOK + command router (always loaded)
├── log.md                        # engineering log — internal, newest first, append-only
├── README.md                     # project overview / quick start
├── LICENSE                       # CC BY-NC-ND 4.0 — immutable notice
├── SECURITY-REVIEW.md            # standing security rules for the public Webpage/ root
├── wrangler.toml                 # Cloudflare Pages config
│
├── 00-Development/               # WORKING docs — gitignored, local only, never shipped
│   ├── Templates/                # this template pack (keep; source for re-installs)
│   ├── 00-After-Work-Steps.md    # release orchestrator (installed, adapted)
│   ├── Audit-Report.md
│   ├── Estonian-Register-Plan.md
│   └── Nepali-Gender-Agreement-Research.md
│
├── 00-Documentation/             # RELEASE docs — durable, user-facing
│   ├── changelog.md              # user-facing release notes, newest first
│   └── User Manual/
│       ├── User-Manual.md        # source of truth — plain Markdown
│       └── User-Manual.html      # shipped copy — same content, product theme
│
├── .agent/                       # ENGINEERING reference — durable, internal
│   ├── README.md                 # architecture map index + division of responsibility
│   ├── 01-…08-*.md               # the eight subsystem references
│   └── agent_instructions/
│       ├── GitPushMD.md          # git/push leaf guide (installed, adapted)
│       ├── UpdateMD.md           # docs-refresh leaf guide (internal task file)
│       └── project-layout.md     # this contract
│
├── Languages/                    # curricula: English, Finnish, Estonian, Nepali, Spanish, Azerbaijani
├── Webpage/                      # PUBLIC Pages root: build.py, src/, standalone/, artifacts
├── functions/                    # Cloudflare Pages Functions (the only place secrets belong)
└── tests/                        # journey + responsive test suites
```

Adaptations from the template pack, and why:

| Template expects | Here | Reason |
|---|---|---|
| `.agent/agent_instructions/build_guide.md` | [`../03-build-pipeline.md`](../03-build-pipeline.md) | The build guide already existed as a numbered `.agent/` file; the pack allows merging the version rules into the project's build guide |
| `.agent/agent_instructions/VersionBump.md` | [`../03-build-pipeline.md#version-bump-protocol`](../03-build-pipeline.md#version-bump-protocol) | Same merge option: one owner for the `vYYYY.MM.DDNN` scheme |
| `.agent/agent_instructions/GitPush.md` | [`GitPushMD.md`](./GitPushMD.md) | Kept the project's own filename; linked from `AGENTS.md` |
| `.agent/agent_instructions/update-docs.md` | [`UpdateMD.md`](./UpdateMD.md) | Kept the project's own filename |
| `.agent/agent_instructions/MakeProjectLean.md` | [`../../00-Development/00-After-Work-Steps.md`](../../00-Development/00-After-Work-Steps.md) step 5 | Cleanup is small enough to live in the orchestrator |
| `.agent/agent_instructions/MCP-Server.md` | **not installed** | TongueBlock is a static/edge web app; it has no long-running native process an agent must inspect. Browser tooling covers the same ground |
| `00-Documentation/UpdateMD.md` = *user upgrade guide* | [`UpdateMD.md`](./UpdateMD.md) = *internal docs-refresh task* | A web app **deploys**; there is no installed copy to upgrade, so no user-facing update guide exists. The filename is kept because the orchestrator and prompts already reference it |

> **`Webpage/` is public.** Every file under it is fetchable by URL. Nothing secret, no scratch
> script, no credential goes there — see [`../../SECURITY-REVIEW.md`](../../SECURITY-REVIEW.md).

---

## 2. One owner per fact

| Fact | Single source of truth | Everyone else must |
|---|---|---|
| What agents must do / never do (pedagogy, build, licence, invariants) | [`../../AGENTS.md`](../../AGENTS.md) | link to it |
| What the app is and how to use it | [`../../00-Documentation/User Manual/User-Manual.md`](../../00-Documentation/User%20Manual/User-Manual.md) (+ `.html`) | link to it |
| What shipped in release X | [`../../00-Documentation/changelog.md`](../../00-Documentation/changelog.md) | link to it |
| How the system is built and wired (modules, data flow, contracts) | [`../README.md`](../README.md) + `../01-…08-*.md` | link to it |
| What happened in a work round | private local `log.md` | keep it out of public links |
| The current version number | the four version files (`01_constants.js`, `sw.js`, `template.html` ×2) | read it there; never from a document |
| How to build / verify / bump | [`../03-build-pipeline.md`](../03-build-pipeline.md) | link to it |
| How to commit and push | [`GitPushMD.md`](./GitPushMD.md) | link to it |
| Which documents to refresh | [`UpdateMD.md`](./UpdateMD.md) | link to it |
| How to run a release (sequence + gates) | [`../../00-Development/00-After-Work-Steps.md`](../../00-Development/00-After-Work-Steps.md) | link to it |
| Which folder a new document belongs in | this file | link to it |

**The rule:** one owner writes the fact; every other mention is a one-line link. If two files
describe the same thing in prose, one of them is wrong.

---

## 3. Doc header convention

Every durable doc opens with one line, filled in for that doc:

```md
> **Scope:** what this file covers · **Owner:** rules | architecture | release docs | engineering log
> · **Does not repeat:** the docs it links to · **Last verified:** version / date
```

---

## 4. Which folder does this go in?

| If it is… | It goes in… |
|---|---|
| A bug report, TODO, plan, research note, audit, scratch analysis | `00-Development/` |
| A release note, user guide, licence, store copy | `00-Documentation/` |
| How the system works, why a decision was made, module contracts | `.agent/` |
| A how-to for agents or maintainers (build, push, docs, release) | `.agent/agent_instructions/` |
| What changed in this working round (internal detail) | `log.md` |
| Anything the runtime, compiler, service worker or a learner reads | `Webpage/` or `Languages/` |

- `00-Development` is **disposable and gitignored** — local only, never ships, may be archived.
- `00-Documentation` is **published** — written for learners, never for the team.
- `.agent` is **internal reference** — precise, link-heavy, updated only when the thing it describes changed.

---

## 5. Command Router

The router lives in **one** place — [`../../AGENTS.md`](../../AGENTS.md) §0 — and is deliberately not
copied here. The command prompts that it points at are in `.github/prompts/`:

| Prompt | Runs |
|---|---|
| `release.prompt.md` | the full orchestrator |
| `bump-version.prompt.md` | version files only |
| `push.prompt.md` | commit + push only |
| `update-docs.prompt.md` | documentation only |

**Precedence:** an explicit narrow command always wins. "Push" never bumps, documents, or builds.
"Bump" never commits or pushes. The pipeline includes every step; a leaf never starts a pipeline.

---

## 6. Release context (shared schema)

The orchestrator's step 1 produces this release context; every later step consumes it:

```yaml
release:
  version: "v2026.12.2801"      # the stamped source version
  display: "v2026.12.2801"      # display form
  tag: ""                       # only if the owner asks for a tag
  kind: "release"               # release | qa
  platforms: ["Cloudflare Pages", "file://"]
  verified: false               # set true by the verify gate
```

> TongueBlock uses a **lowercase** `v` in both source and display forms and does not tag releases by
> default; Cloudflare Pages deploys on push to `main`. Version mechanics are owned by
> [`../03-build-pipeline.md#version-bump-protocol`](../03-build-pipeline.md#version-bump-protocol).

---

## 7. Non-negotiables

1. **Link, never copy.** Duplicated prose is a defect, not a convenience.
2. **Affected docs only.** A round updates the documents it changed; it does not rewrite the set.
3. **Audience discipline.** User-facing files contain no file paths, test names, build mechanics,
   branch names, or agent notes.
4. **One change history per audience.** `log.md` = internal; `changelog.md` = user-facing.
5. **Version truth lives in the version files.** Read it there; never from a document.
6. **Fail-stop on release.** Any gate fails → stop before push and report the failing step.
7. **Idempotent steps.** Re-running a step is safe; never reuse a version.
8. **Documentation-only edits need no build and no version bump.**

---

## 8. Install checklist

- [x] `00-Development/` (gitignored, local only), `00-Documentation/`, `.agent/`, `log.md`, `README.md` exist.
- [x] `00-Documentation/changelog.md` exists with a header and its first entry.
- [x] `00-Documentation/User Manual/` holds exactly `User-Manual.md` and `User-Manual.html`.
- [x] Every leaf guide has exactly one installed location, linked from §2.
- [x] The command router exists once, in `AGENTS.md` §0.
- [x] Command prompts exist in `.github/prompts/` and point at real files.
- [x] No template placeholder remains in an installed file.
- [x] The template pack is retained at `00-Development/Templates/`.
