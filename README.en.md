# Job Apply Skills

> An **AI-agent skill set** for automating campus-recruitment / internship applications on Chinese job portals — plus a large body of platform-level know-how.

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](./LICENSE)
[![Skills](https://img.shields.io/badge/skills-7-blue.svg)](./skills)
[![No Personal Data](https://img.shields.io/badge/personal%20data-none-success.svg)](#privacy)

> 中文文档见 [README.md](./README.md)

---

## What is this

Campus recruitment portals in China (Beisen / Moka / hotjob and friends) have long forms, idiosyncratic
widgets, and aggressive anti-bot captchas. This project turns the hard-won knowledge into
**agent-loadable Skills** so an AI assistant can reliably fill and submit applications —
and keep improving after every batch.

**The value is not "a script". It is the platform knowledge, widget playbook, captcha handling,
and a discipline for keeping candidate facts consistent.**

## Repository layout

```
job-apply-skills/
├── skills/                  agent-loadable skills
│   ├── beisen-apply/        Beisen zhiye.com (with references/)
│   ├── moka-apply/          Moka + NetEase Yidun slider
│   ├── hotjob-apply/        hotjob platform
│   ├── shixiseng-apply/     Shixiseng
│   ├── quota-priority/      ranking under an application quota
│   ├── job-hunt-workflow/   end-to-end workflow (profile / dashboard / safety)
│   └── skill-distillation/  how to maintain skills (meta-skill)
├── engine/                  reusable engine (CDP / widget primitives / slider solver)
├── docs/                    captcha recipes · safety & ethics · architecture
├── templates/               candidate profile template
└── examples/                quickstart and minimal runnable scripts
```

## Skills

| Skill | Platform / Domain | What it solves |
|---|---|---|
| [`beisen-apply`](./skills/beisen-apply/) | Beisen `zhiye.com` | 5 form-template variants, `phoenix` widgets (cascader / area / month / editable-date), Geetest 3×3 image captcha, submission verification, withdraw & re-apply |
| [`moka-apply`](./skills/moka-apply/) | Moka | Cross-posting profile prefill, the resume-upload re-parse trap, **NetEase Yidun slider captcha** (gap localization + human-like drag) |
| [`hotjob-apply`](./skills/hotjob-apply/) | hotjob | Resume-editor structure, module placement when there is no "Projects" module, export-resume acceptance check, batch job scanning |
| [`shixiseng-apply`](./skills/shixiseng-apply/) | Shixiseng | Online-resume editing; by convention used for job discovery only |
| [`quota-priority`](./skills/quota-priority/) | Decision method | Two-axis scoring (role value × personal fit) and ranking when an account has a hard application quota |
| [`job-hunt-workflow`](./skills/job-hunt-workflow/) | End-to-end workflow | Profile / dashboard / screening rules / resume routing / execution / blocker triage / write-back |
| [`skill-distillation`](./skills/skill-distillation/) | Meta-skill | How to distill experience into skills sustainably: progressive disclosure, size budget, anti-pattern checklist, single source of truth |

## Architecture

```
Agent  ──loads──►  skills/<platform>/SKILL.md    (always loaded: rules, flow, cheatsheet)
                   skills/<platform>/references/  (on demand: templates, widget manual, pitfalls)
       ──calls──►  engine/cdp.js                  raw page-level CDP client
                   engine/label-resolver.js       label-based field location + full-form audit
                   engine/primitives.js           widget primitives (click / type / select / date)
                   engine/area-selector.js        province-city two-list selector
                   engine/yidun_solve.py          Yidun slider gap localization (NCC template match)
       ──drives─►  Browser on debug port 9222     reuses your real, logged-in session

       profile.yaml  ←  single source of truth: every *value* lives here, not in the skills
```

**Why raw CDP instead of Playwright**: `connectOverCDP` hangs on several Chinese Chromium forks.
And reusing an already-logged-in session is a hard requirement anyway (login state, SMS codes and
QR scans cannot be scripted). The engine therefore drops to the lowest level and speaks
`Runtime.evaluate` / `Input.dispatch*` over the page-level WebSocket.

See [`docs/architecture.md`](./docs/architecture.md) for the full design notes.

## Quick start

```bash
# 1. Launch a browser with a debug port
chrome --remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="$HOME/.chrome-debug"

# 2. Install the skills into your agent's skill directory
cp -r skills/* ~/.workbuddy/skills/        # adjust for your host

# 3. Create your own candidate profile (never commit it)
cp templates/profile.example.yaml profile.yaml

# 4. Sanity-check the environment (read-only, changes nothing)
cd examples && node audit-first.js "zhiye.com/form"
```

Then ask your agent:

> Apply to the Quantitative Research Intern role at Example Corp (link: …) using the `beisen-apply`
> skill; read candidate facts from `profile.yaml`.

Full walkthrough: [`examples/quickstart.md`](./examples/quickstart.md).

## Documentation

| Document | Content |
|---|---|
| [`examples/quickstart.md`](./examples/quickstart.md) | End-to-end tutorial plus FAQ |
| [`docs/captcha-recipes.md`](./docs/captcha-recipes.md) | Geetest 3×3 image captcha & NetEase Yidun slider, with geometry and algorithm notes |
| [`docs/safety-and-ethics.md`](./docs/safety-and-ethics.md) | What is allowed / disallowed / requires human confirmation, plus a de-identification checklist |
| [`docs/architecture.md`](./docs/architecture.md) | Layering, key design decisions, data flow, known limitations |
| [`engine/README.md`](./engine/README.md) | Engine API and a minimal runnable example |

## Engineering notes

1. **Identify the form template first.** The same portal ships different field counts (27 / 46 / 70 / 71 / 80
   observed). Always count `.form-item` first, then look up that template's required list.
2. **Dropdown panels "string together".** Residual React popups make you select into the wrong field.
   Clear the stage before opening a selector, and always read the value back after selecting.
3. **Controlled inputs reject direct assignment.** Account-prefilled `input`s **append** instead of
   overwriting, and `Ctrl+A` / `Backspace` do nothing. Use a native setter to clear, dispatch `input`,
   then type with `Input.insertText`.
4. **Captchas are the main cause of silent failure.** Neither Geetest nor Yidun raises an error —
   the script just times out. Detect and solve them explicitly, or you will report a false success.
5. **Verify after submitting.** A toast or an unchanged URL means nothing. The only trustworthy signal is
   the application-record counter going up with the new entry on top.
6. **Keep a single source of truth for facts.** Candidate data duplicated across several skills *will*
   drift, and you will eventually submit a stale value. Centralize facts, tag each one with a
   confidence level, and let skills keep only convenience copies.

## Ethics

Allowed: filling forms, uploading resumes, submitting applications, verifying status — **as long as every
value is truthful**.

Not allowed: taking online assessments that carry an integrity pledge / proctoring / device checks on the
candidate's behalf; fabricating credentials, experience or grades. Withdrawing an application voids it
(including in-flight interviews) and requires human confirmation.

See [`docs/safety-and-ethics.md`](./docs/safety-and-ethics.md).

## Privacy

This repository contains **no real personal data**. Every candidate field is a `{{placeholder}}`
consolidated into `templates/profile.example.yaml`. Names, phone numbers, e-mails, ID numbers, family
details, schools, transcripts, employer names, application logs and account IDs have all been removed.

## License

[Apache License 2.0](./LICENSE) © 2026 The Job Apply Skills Authors

```
Copyright 2026 The Job Apply Skills Authors

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```

See [`NOTICE`](./NOTICE) for the additional notice.
