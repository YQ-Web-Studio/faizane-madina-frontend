<!-- BEGIN:mandatory-skill-routing -->
# Mandatory Skill Routing (Auto-Activation)

Repository skills live in `.agents/skills/` and load via progressive disclosure. Whenever a task matches any row below, you **MUST** read the matching `SKILL.md` **before** writing code, proposing architecture, or completing verification (skip only for trivial 1-line factual Q&A):

| Task / Context | Required Skill(s) to Read First |
| :--- | :--- |
| Any non-trivial code edit, feature, or refactor | `karpathy-guidelines` |
| Web UI design, redesign, polish, UX, or accessibility review | `web-design-guidelines`, `impeccable` |
| Browser testing, E2E verification, Playwright scripts, or visual PR evidence | `playwright-cli` |
| Auth, payments, webhooks, API routes, CI workflows, secrets, or security reviews | `security-audit` |
| Creating any Pull Request | `automated-pr-creator` |

**Enforcement:** State briefly which skill(s) you loaded when starting work, and follow their checklists without skipping steps.
<!-- END:mandatory-skill-routing -->
