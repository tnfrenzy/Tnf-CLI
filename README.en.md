<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-white.png">
  <img src="docs/assets/logo-black.png" alt="TNF" width="132">
</picture>

# TNF CLI

**Give an order in one sentence, in Vietnamese or English. A team of Claude Code agents works on your repo, and you watch each role at work on a single screen.**

English | [Tiếng Việt](README.md)

[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-0078D6.svg)](#install)
[![Node](https://img.shields.io/badge/Node.js-%E2%89%A5_22.5-339933.svg)](#run-from-source)
[![Version](https://img.shields.io/badge/version-0.1.14-informational.svg)](package.json)
[![Sponsors](https://img.shields.io/badge/♥_sponsor-GitHub_Sponsors-ea4aaa.svg)](https://github.com/sponsors/tnfrenzy)

<img src="docs/images/city.webp" alt="TNF Tower: every environment is a floor in the building" width="920">

**[▶ Watch the intro video (79 s, with narration and music)](docs/images/tnf-cli-intro.en.mp4)**

</div>

---

**TNF CLI** is a web app that runs **locally on Windows** and drives the native **[Claude Code CLI](https://docs.claude.com/en/docs/claude-code)** (`claude -p`) on your machine using your **claude.ai subscription quota** (no API key, no per-token billing). Each project is an **environment** (a floor in the TNF Tower building); every coding command runs in its **own git worktree**, so your main repo stays clean.

> The UI defaults to Vietnamese and has an English option in Settings. Some documents under `docs/` are written in Vietnamese.

## Table of contents

- [Highlights](#highlights)
- [Interface](#interface)
- [How it works](#how-it-works)
- [Main features](#main-features)
- [Install](#install)
- [Configuration](#configuration)
- [Command line](#command-line)
- [Where data is stored](#where-data-is-stored)
- [Safety rules](#safety-rules)
- [Source map](#source-map)
- [Documentation](#documentation)

## Highlights

| | |
|---|---|
| **One sentence, a whole team** | Type a request in Vietnamese or English; the controller splits it across analyst, planner, critic, implementer, qa and debug roles and tracks every step. |
| **Safe for your real repo** | Each coding run happens in a worktree on branch `tnf/<environment>/<run-id>`; agents may commit but are **forbidden to push**, `rm -rf` or `reset --hard`. |
| **Evidence after every run** | Diff (combined or per-task), test results, QA verdict, commit marks, per-line comments and a "Continue from here" button. |
| **Ideas become a task queue** | An idea is split into small commands with dependencies, linted, then run sequentially or in parallel. |
| **Multiple accounts, automatic failover** | Each Claude account has an isolated profile (`CLAUDE_CONFIG_DIR`); on a quota limit the app switches account or schedules the exact old session to resume. |
| **See what agents are doing** | A city view and a 2.5D isometric office: each role is a character seated at the right desk with speech bubbles and work animations. |
| **Token-frugal** | Mechanical work (split linting, repo scanning, event coalescing) is done in code; an agent is only called when reasoning is needed. |
| **Repo Audit** | A no-token mechanical scan, a critic agent that drops false alarms, and simple fixes applied by code on a separate branch. |
| **Use it from your phone** | The UI shrinks to a 375 px layout, reached through an authenticated tunnel (Tailscale). |
| **Honest costs** | Tokens and costs shown are **estimates**, always labelled as such in the UI. |

## Interface

The UI is **a single screen**: a control panel on the left, the city or office scene on the right, and every other feature opens as a floating window.

**2.5D office.** Click a floor to step inside. Every running command has its agent seated at a desk across 4 workrooms; the chip at the right shows how many commands and agents are working and the name of each role.

<p align="center"><img src="docs/images/office.webp" alt="2.5D office with agents at work" width="920"></p>

**Task queue.** Describe an idea and it is split into small commands with dependencies; you approve them, then run one at a time or all at once.

<p align="center"><img src="docs/images/queue.webp" alt="Task queue with an idea and its commands" width="920"></p>

<table>
<tr>
<td width="50%"><b>Repo Audit.</b> Pick what to audit: bugs, duplicate/junk code, folder structure, docs, security.<br><br><img src="docs/images/audit.webp" alt="Repo Audit window"></td>
<td width="50%"><b>Proposal agents.</b> Tick groups (features, security, agents/skills, UI, testing, performance); each group yields 5 proposals.<br><br><img src="docs/images/scout.webp" alt="Proposal agents window"></td>
</tr>
<tr>
<td width="50%"><b>Settings.</b> CLI accounts, characters, shortcuts, tuning, phone, automation, release, MCP, permissions.<br><br><img src="docs/images/settings.webp" alt="Settings window"></td>
<td width="50%"><b>History.</b> Every run with an estimated cost, filterable by environment and status.<br><br><img src="docs/images/history.webp" alt="History window"></td>
</tr>
</table>

**Phone.** The same UI in a narrow layout, used through an authenticated tunnel.

<p align="center"><img src="docs/images/phone.webp" alt="UI on a phone" width="300"></p>

> Screenshots come from demo mode (fake CLI, sample data), not real data.

## How it works

### Architecture

```mermaid
flowchart LR
  U["User<br/>browser or phone"] -->|"HTTP and WebSocket<br/>token + Origin check"| S["Local server<br/>127.0.0.1:4800"]
  subgraph APP["TNF CLI"]
    S --> RM["RunManager<br/>run lifecycle"]
    RM --> Q["Command queue<br/>ideas to tasks"]
    RM --> DB[("SQLite<br/>runs, events, artifacts")]
    RM --> GIT["Git worktree<br/>branch tnf/env/run-id"]
    S --> UI["Single-screen UI<br/>city and office scenes"]
  end
  RM -->|"spawn without a shell<br/>stream-json"| CLI["Claude Code CLI<br/>claude -p"]
  CLI --> AG["Subagents<br/>analyst, planner, critic,<br/>implementer, qa, debug"]
  AG -->|"edit code, run tests, commit"| GIT
```

### How one command travels through the system

```mermaid
sequenceDiagram
  actor U as You
  participant UI as UI
  participant S as Server
  participant R as RunManager
  participant G as Git worktree
  participant C as Claude Code CLI
  U->>UI: Give an order in one sentence
  UI->>S: POST /api/runs (with token)
  S->>R: startRun
  R->>R: check subscription login, pick account and model
  R->>G: create a worktree and branch
  R->>C: spawn claude -p (prompt via stdin)
  loop every stream-json event
    C-->>R: text, tool, agent started or finished
    R-->>S: store in SQLite, broadcast over WebSocket
    S-->>UI: character at desk, speech bubble
  end
  C-->>R: result, estimated cost
  R-->>UI: diff, tests, QA verdict, commit
  U->>UI: review, comment, merge the branch
```

### Lifecycle of a coding run

```mermaid
flowchart LR
  A["analyst<br/>analysis"] --> P["planner<br/>plan and tasks"]
  P --> C["critic<br/>review"]
  C -->|"needs changes"| P
  C -->|"approved"| I["implementer<br/>up to 2 tasks per turn"]
  I --> QA["qa<br/>test, typecheck, build"]
  QA -->|"PASS"| OK["Commit on the tnf branch<br/>diff, tests, verdict"]
  QA -->|"FAIL"| D["debug"]
  D --> QA
```

Small commands (size 1) run with a **single agent** to save tokens; larger commands use all the roles above.

### From an idea to merged code

```mermaid
flowchart TD
  IDEA["Idea in Vietnamese or English"] --> IV{"Idea detailed enough?"}
  IV -->|"no"| Q["Ask up to 5 questions"]
  IV -->|"yes"| SP
  Q --> SP["Split into small commands with dependencies<br/>with critic review in the same run"]
  SP --> LINT["Mechanical lint in code<br/>file conflicts, contracts, dependencies, verify"]
  LINT --> AP["You approve the commands"]
  AP --> RUN["Run all or in parallel<br/>one worktree per command"]
  RUN -->|"quota reached"| WAIT["Schedule an automatic resume<br/>after the quota refreshes"]
  WAIT --> RUN
  RUN --> INT["Integration command and final review"]
  INT --> CM["Committed"]
  CM --> MG["Merge the branch into main"]
```

### States of a queued command

```mermaid
stateDiagram-v2
  [*] --> pending_approval
  pending_approval --> approved: approve
  pending_approval --> skipped: skip
  approved --> running: run
  running --> committed: commit, or finished clean
  running --> failed: run error, timeout, cancelled
  failed --> approved: run again
  committed --> merged: merge branch
  merged --> [*]
```

In the UI these states are shown in Vietnamese: *chờ duyệt* (pending approval), *đã duyệt* (approved), *đang chạy* (running), *đã commit* (committed), *đã gộp* (merged), *lỗi* (failed), *bỏ qua* (skipped).

### Quota, accounts and automatic resume

```mermaid
flowchart TD
  R["Run in progress"] --> L{"5-hour quota reached?"}
  L -->|"no"| OK["Keep running"]
  L -->|"yes"| N["Record a durable account cooldown"]
  N --> F{"Backup account available?"}
  F -->|"yes, auto-switch on"| SW["Switch to another account"]
  F -->|"no"| T["Schedule for when the quota refreshes"]
  SW --> R
  T --> RS["Resume the exact old session (--resume)"]
  RS --> R
```

## Main features

### Idea and task queue

- Describe an idea (up to 2,000 characters). An agent splits it into at most 18 small commands; the controller adds an **integration** command and a **final review** command.
- Each command has related files, dependencies, a check command (`verify`), acceptance criteria and a contract between commands (shared skeleton).
- Independent commands run in parallel (capped by `queue.maxParallel`), each in its own worktree; dependent commands chain on the previous command's branch.
- Tick **"Auto-approve everything and run"** right when splitting.
- A command that fails on a dependency merge conflict is handed to the `debug` role and retried; lessons from failed commands are recorded (`lessons.md`) so later splits avoid repeating them.
- Autopilot (off by default) can delete merged commands after N days and prune branches under safe conditions.

### Proposal agents

Pick the groups to brainstorm in (features, security, agents/skills, UI, testing and reliability, performance). **Each group returns exactly 5 proposals** with goal, rationale, scope, risk and difficulty. The agent only reads the repo (and the web if you allow it) and changes nothing. You approve each proposal and send it to the idea splitter.

### Repo Audit

```mermaid
flowchart LR
  S["Mechanical scan<br/>no tokens"] --> PF["Rule prefilter<br/>vendor, fixtures, script-generated copies"]
  PF --> CR["Read-only critic agent<br/>keeps or drops each finding, with evidence"]
  CR --> REP["Final report<br/>dismissed items are remembered for next scans"]
  REP --> MECH["Mechanical fixes in code<br/>separate branch, no agent"]
  REP --> Q["The rest become Queue commands<br/>run in a worktree, awaiting your approval"]
```

Pick from 5 work groups: bug fixes, duplicate/junk code, folder structure, docs (CLAUDE.md, AGENTS.md, README, HANDOVER), security (hardcoded secrets, tracked sensitive files, risky code patterns, missing `.gitignore` entries). Secret values are **never** printed or copied into reports. There is an ignore list (`.audit-ignore` in the repo or the "Ignore from now on" button) and a comparison with the previous scan.

### Office and city view

- The city shows the buildings: TNF Tower (one floor per environment), 3D Model Workshop, Video Workshop, AI Training, API Gate.
- The 2.5D office has 4 workrooms with enough desks for 4 parallel commands; when desks run out, agents wait in the room's waiting strip.
- The status chip and the "Floor in view" line show how many commands and agents are active and the name of each role.
- The sidebar collapses to an icon column and there is a full-scene mode (⛶ button, `Esc` to leave).

### Accounts, quota and models

- Add several Claude Code accounts (each with its own `CLAUDE_CONFIG_DIR`) and assign accounts and models per role group (Coding, Ideas, 3D Workshop).
- Quota cooldowns are stored durably in `cli-accounts.json`; the app can fail over automatically or schedule a resume.
- Subscription login through the CLI only. The app runs `claude auth status` (result cached 60 seconds) and refuses to run if it detects API billing mode.

### Stall detection and run safety

- A run that makes no progress or loops on a tool gets a badge; there are Stop and Skip buttons and a `run.stall` webhook.
- Tool permissions per environment (granted in Settings) and an allow-list of commands per project.

### Role and skill library

Versioning and restore for roles and skills, regression cases per role (read-only trial `claude -p` runs), and an effectiveness table for each role across runs. Library skills can be loaded **on demand** (optional): the agent only receives the name and description and reads the skill body when needed.

### 3D Workshop

An agent builds 3D models with CadQuery, renders them with Blender, validates glTF and exports `STEP`, `GLB`, `USDZ`. See [docs/DESIGN-3D.md](docs/DESIGN-3D.md).

### Video Workshop

> **Experimental:** the 5th building in the city view; features are missing and may change.

You describe the video; the `video-coder` role (Claude) writes a single-page animation using the project's motion library and style templates, the app builds a draft, captures a contact sheet for self-review, then renders the final cut.

- **How it renders:** the HTML/JS page written by Claude runs in headless Edge/Chrome; the renderer steps through each frame, captures it and stitches the frames into an MP4 with ffmpeg.
- **Safety:** the agent can only read and write inside the video project folder (Read, Grep, Glob, Write, Edit); no Bash, no network. The renderer blocks network access for the page Claude wrote.
- Requires [ffmpeg](https://ffmpeg.org/) (on PATH or set in Settings) and Edge or Chrome. The motion library lives in `config/codevideo/`; see `config/codevideo/MOTION.md`.

### External tools and automation

MCP connections and per-environment permissions; UI preview by screenshot; webhooks, Autopilot and syncing gitignored files (e.g. `.env`) into the worktree together with a time-limited setup command ([docs/WORKTREE-SETUP.md](docs/WORKTREE-SETUP.md)). The API Gate building lets you attach your own read-only API as a floor in the building.

## Install

### With Setup.exe (recommended, no Node needed)

1. Download `TNF-CLI-Setup-<version>.exe` from **Releases** and run it. The installer **needs no admin rights**, installs to `%LOCALAPPDATA%\TNF\Controller` and adds a system-tray icon.
2. Prerequisites: **Claude Code CLI signed in** with a claude.ai account (`claude auth status`) and **Git for Windows** on PATH.
3. Open **TNF CLI** from the Start Menu. To try it without spending quota, pick the **demo mode** shortcut.

Installing over an older version keeps `data\`, `workspace\` and `controller.json`. Before installing over it, **fully quit the app** (tray icon, then Quit), then reopen and press Ctrl+F5.

### Run from source

Requirements: Windows, Node.js ≥ 22.5, Git for Windows, Claude Code CLI signed in with a claude.ai subscription (do not set `ANTHROPIC_API_KEY`).

```powershell
git clone https://github.com/tnfrenzy/tnf-cli.git
cd tnf-cli
npm install
.\scripts\start.ps1            # real run
.\scripts\start.ps1 -Demo      # fake CLI, replays fixtures, spends no tokens
```

The server prints an address like `http://127.0.0.1:4800/#token=...`; open exactly that address (the token is printed once).

### Build the installer

```powershell
npm run package      # build\app\
npm run installer    # build\TNF-CLI-Setup-<version>.exe (needs Inno Setup 6)
```

## Configuration

Settings live in `config/controller.json` (the installer keeps this file on upgrade). Commonly tuned groups:

| Key | Meaning |
|---|---|
| `defaults.model`, `defaults.maxTurns`, `defaults.maxBudgetUsd` | Default model and caps for a run |
| `limits.*` | Hard caps on turns, budget and role calls |
| `queue.maxParallel` | How many coding commands run in parallel (also editable in the UI) |
| `queue.splitter.*` | Idea splitting: `webSearch`, `interview`, `critic`, `autoIntegrate`, `singleRun`, `lint` |
| `queue.smallSingleAgent`, `queue.skipCleanReview` | Token savers: small commands use one agent; skip the final review when integration is clean |
| `queue.integratePreflight` | Run typecheck, test and build in code before the integration command (off by default) |
| `queue.scopeGuard.enabled`, `queue.lessons.enabled`, `queue.replan.enabled` | Hold commands that may conflict, record lessons, re-plan when a command fails |
| `ideaAgents.*` | Models and cost caps for the idea agents (proposals, splitter, critic) |
| `server.allowedOrigins` | Origins allowed when used through a tunnel (phone) |
| `librarySkillMode` | Load Library skills verbatim or on demand |

Most settings can also be changed in **Settings** inside the UI.

## Command line

```powershell
npm run tnf -- status                               # login and billing guard
npm run tnf -- accounts list                        # list Claude Code CLI accounts
npm run tnf -- accounts add "Work"                  # add an isolated Claude account profile
npm run tnf -- run "Add a tnf version command" --project controller
npm run tnf -- projects add controller --repo D:\code\repo --base main
npm run tnf -- list                                 # run history
npm run typecheck                                   # TypeScript check (server and UI)
npm run test:fast                                   # fast suite (accounts, stream, i18n, release)
npm test                                            # full test suite, no real CLI calls
npm run privacy:scan                                # scan for personal data or secret leaks
```

## Where data is stored

```
%LOCALAPPDATA%\TNF\Controller\            (installed)  or  the project folder (run from source)
├── app\        program code (replaced on upgrade)
├── data\       controller.db (SQLite), controller.token, cli-accounts.json, projects\<environment>\queue.json, audits\
└── workspace\  worktrees\ (code in progress), runs\ (per-run streams and files), nm-cache\
```

Nothing leaves your machine except the `claude` calls made with your own account. The `data\` folder is never committed.

## Safety rules

- The server listens on `127.0.0.1` only; every API and WebSocket requires a token and an `Origin`/`Host` check.
- Runs in Claude Code subscription mode: `ANTHROPIC_API_KEY` is removed, and `--bare` or `--dangerously-skip-permissions` are never used.
- `claude` is spawned without a shell; `~/.claude/settings.json` is never modified and no global hooks are installed.
- Coding agents work only in worktrees; they are forbidden to push, `rm -rf`, `reset --hard` or switch to another branch.
- Content fetched from the web is untrusted data; agents do not follow instructions embedded in it.
- Per-environment permissions are a **guardrail for cooperative agents, not a security sandbox**.

## Source map

| Folder | Contents |
|---|---|
| `src/core/run/` | Run lifecycle, CLI accounts and cooldowns, stream parser, billing guard, tool permissions |
| `src/core/queue/`, `src/core/ideas/` | Command queue, idea splitting, critic, lint, lessons |
| `src/core/audit/` | Repo Audit: scanner, prefilter, critic, mechanical fixes, report |
| `src/core/git/` | Worktrees, branch merging, branch cleanup |
| `src/server/` | HTTP and WebSocket, auth, route groups |
| `src/cli.ts` | The `tnf` command |
| `ui/src/` | React UI: city scene, 2.5D office, windows |
| `config/` | Configuration, role prompts, video motion library |
| `tests/` | 5,000+ tests (fake CLI, spends no quota) |

## Documentation

| Document | Contents |
|---|---|
| [Agent guide (AGENTS.md)](AGENTS.md) | Hard rules, test commands and source map for a fresh agent session |
| [Handover (HANDOVER.md)](docs/HANDOVER.md) | Current state and open items |
| [Detailed guide](docs/GUIDE.md) | Install, configuration, phone, role library, queue, Blender |
| [Specification](docs/CONTEXT-SPEC-v1.md) | The system's effective specification |
| [Queue and ideas](docs/PLANNER-QUEUE.md) | How ideas are split into tasks |
| [Auto-resume on quota](docs/QUOTA-AUTO-RESUME.md) | Scheduling and recovery design |
| [On-demand Library skills](docs/library-skills.md) | Loading skills on demand per run |
| [Stall detection](docs/stall-watch.md) | How stalled runs are detected and handled |
| [3D Workshop](docs/DESIGN-3D.md) | 3D model agent and Blender rendering |
| [Role evaluation](docs/ROLE-EVAL.md) | Per-role regression cases and score storage |
| [Role effectiveness](docs/ROLE-STATS.md) | Per-role effectiveness table and suggestions |
| [Worktree setup](docs/WORKTREE-SETUP.md) | Copying gitignored files and running setup commands |
| [Release notes](https://github.com/tnfrenzy/tnf-cli/releases) | Changes in each version |

## Sponsor

This project is maintained by one person. If the app helps your work, you can support it through **[GitHub Sponsors](https://github.com/sponsors/tnfrenzy)**. Thank you.

## License

Apache-2.0, see [LICENSE](LICENSE) and `NOTICE`. Copyright 2026 tnfrenzy. Third-party libraries keep their own licenses.
