# `.agent/` — TongueBlock Agent Architecture Map

This folder is the **architecture map** of the workspace: how the system is actually built today, split by
subsystem so an agent can load only the part it needs.

It is **not** the rulebook. The rulebook is [`../AGENTS.md`](../AGENTS.md) — the pedagogical standards,
cardinal rules, and quality checklist that agents must obey. These files describe *what exists*;
`AGENTS.md` describes *what must be true*.

## Division of responsibility (avoid duplicate facts)

| Question | Home |
|---|---|
| What must agents do / never do? | [`../AGENTS.md`](../AGENTS.md) |
| What are the two content layers, and what is shared across languages? | rule → [`../AGENTS.md`](../AGENTS.md) §5; folder mapping & status → [`02-curriculum-model.md`](./02-curriculum-model.md#content-layers-standard-core-vs-register) |
| How is the system built and wired? | this folder (`.agent/`) |
| Manual documentation for humans | [`../00-Documentation/`](../00-Documentation) |
| Which tales and sources a language may use, and how they must be credited | rule → [`../AGENTS.md`](../AGENTS.md) §2.9; the language's own verified list, community credits and "could not verify" items → `Languages/<Language>/Sources.md` |
| Plans, rollout specs, design rationale | [`../00-Development/`](../00-Development) |
| What changed, when, and why | [`../log.md`](../log.md) |
| Which folder a document belongs in, and who owns each fact | [`agent_instructions/project-layout.md`](./agent_instructions/project-layout.md) |

> **One home per fact.** A fact stated in two places will drift. In October 2026 an audit of `AGENTS.md`
> found 10 stale facts purely because the same knowledge lived in code *and* prose — the concrete examples
> and the detection recipes are in [`08-invariants-and-traps.md`](./08-invariants-and-traps.md). When
> something here becomes wrong, fix it here — do not restate it elsewhere.

## Index

| File | Covers | Primary sources |
|---|---|---|
| [`01-architecture-overview.md`](./01-architecture-overview.md) | The four subsystems, repo map, data flow, **the two-layer content model**, distribution targets, tech stack and hard constraints | whole repo |
| [`02-curriculum-model.md`](./02-curriculum-model.md) | Language/level/lesson structure, **the two content layers (Standard Core vs Register)**, CEFR bands & pedagogical scope, Markdown → app data model, prompt-table contract | [`../Languages/`](../Languages), `build.py` |
| [`03-build-pipeline.md`](./03-build-pipeline.md) | `build.py` internals: parsing order, text transforms, bundling, distribution targets, the prompt-parity audit, version-bump protocol | [`../Webpage/build.py`](../Webpage/build.py), [`../Webpage/next_version.py`](../Webpage/next_version.py), [`../Webpage/verify_prompts.py`](../Webpage/verify_prompts.py) |
| [`04-web-app-runtime.md`](./04-web-app-runtime.md) | The 17 JS modules and 12 stylesheets, load order, boot sequence, the brand icon system, global course search, views, state and persistence | [`../Webpage/src/`](../Webpage/src) |
| [`05-drill-engines-and-modalities.md`](./05-drill-engines-and-modalities.md) | The 5 interaction modalities, Blocks/Match engines, distractor generation, assessment scoring, Polish mode | `src/js/07`–`11` |
| [`06-audio-insights-and-coach.md`](./06-audio-insights-and-coach.md) | Hybrid dual-mode TTS, **the microphone facade (`SpeechRec`) and its release contract**, bilingual multi-segment coach, voice catalogues, insight engine contract | [`../Webpage/src/js/02_audio.js`](../Webpage/src/js/02_audio.js), [`05_coach.js`](../Webpage/src/js/05_coach.js) |
| [`07-edge-deployment-and-pwa.md`](./07-edge-deployment-and-pwa.md) | Cloudflare Pages Functions, auth gate, TTS proxy, PWA/service worker, deployment flow | [`../functions/`](../functions), [`../wrangler.toml`](../wrangler.toml) |
| [`08-invariants-and-traps.md`](./08-invariants-and-traps.md) | Hard invariants that break things when violated, known drift traps, verification recipes | all of the above |
| [`agent_instructions/project-layout.md`](./agent_instructions/project-layout.md) | Folder skeleton, one owner per fact, which folder a doc belongs in, release-context schema | whole repo, [`../AGENTS.md`](../AGENTS.md) |
| [`agent_instructions/GitPushMD.md`](./agent_instructions/GitPushMD.md) | Git/push workflow, pre-push gate, local repo leanness and history reset | `Webpage/build.py`, `git`, [`../log.md`](../log.md) |
| [`agent_instructions/UpdateMD.md`](./agent_instructions/UpdateMD.md) | Docs-refresh task spec — which docs to audit and how | `.agent/*.md`, [`../AGENTS.md`](../AGENTS.md) |

## Keeping this map honest

- **State the verification scope.** Each file records a `Verified:` line; include the app version for
  runtime/build checks and the date/source scope for curriculum or live-deployment checks.
- **Prefer verifiable claims.** Cite file paths (and line numbers where useful) so a reader can confirm
  the claim in one hop.
- **Update this folder in the same change that alters architecture**, and record the change in
  [`../log.md`](../log.md) per AGENTS.md Cardinal Rule 3.
- **Rebuilding is never required for edits inside `.agent/`** — nothing here is read by the compiler,
  the service worker, or the runtime. It is documentation only.

---

_Verified: 2026-12-28 (`v2026.12.2801`) — The full editions are byte-identical at **13,730,905 bytes** each. Standalones: Finnish **3,144,395 bytes**, Estonian **3,142,263 bytes**, Nepali **3,988,551 bytes**, Spanish **2,752,295 bytes**, Azerbaijani **2,665,440 bytes**, Finnish → English **2,654,958 bytes**, Estonian → English **2,638,486 bytes**, Spanish → English **2,642,124 bytes**, Nepali → English **2,937,277 bytes**, Azerbaijani → English **2,682,418 bytes**, Azerbaijani → Estonian **3,260,844 bytes** (13 artifacts total). The runtime has **17 JS modules**, **12 stylesheets**, **6 UI locale JSONs** (989 keys each), 67 brand icons and 9 static modal definitions. See the [curriculum model](./02-curriculum-model.md) for course inventory and the [release log](../log.md) for test results. Earlier: 2026-12-09 (`v2026.12.0904`) — full editions 13,731,168 bytes._
