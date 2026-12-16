<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# GitHub collaboration rules

This repo deploys from `main` through Netlify. Never commit directly to `main`; all work should happen on a descriptive branch and return through a PR.

Before starting new work:

```bash
git checkout main
git pull
git checkout -b feature/your-feature-name
```

Use readable branch prefixes:

- `feature/` for new functionality
- `fix/` for bug fixes
- `update/` for content or copy changes
- `chore/` for config, dependencies, cleanup

Commit in small, focused chunks with messages that describe what changed, such as `add member profile page with Supabase fetch`, `fix auth redirect loop on login`, or `update homepage hero copy`. Avoid vague messages like `changes`, `wip`, or `fix stuff`.

Before pushing a branch, opening a PR, or requesting reviewers, show Justin the completed local changes, summarize the verification performed, and wait for explicit approval to publish. After approval, push the branch, open a PR, write the description in the PR documentation format below, and link the Netlify deploy preview URL. A second review before merging is welcome but optional; Justin decides when to merge.

Loose ownership boundaries:

- Luke: overall architecture, Supabase schema, auth, core layout.
- Justin: to be defined based on what Justin is actively building.

Luke's review is not required for any change, including Supabase schema, migrations or auth, and must not block work. Mention notable database or auth changes in the PR description so they are easy to find. If production breaks, still use a `fix/` branch and PR; flag Luke first if the issue is urgent and genuinely production-breaking.

If `main` changes while a branch is active, sync it into the branch:

```bash
git fetch origin
git merge origin/main
```

## Pull requests

Every PR description follows the PR documentation format (Notion Skills Registry, "PR documentation"). Use `.github/pull_request_template.md`, which has the same headings. Aim for about 150 to 250 words, in plain language. Always link the Netlify deploy preview URL (`https://deploy-preview-<PR number>--ipn-member-portal.netlify.app`).

1. **Headline:** one plain-language line at the top saying what changed.
2. **What changed:** 2 to 4 bullets on what a user would notice.
3. **How it works:** only for new workflows, integrations, automations, or pipelines. 3 to 6 plain steps from trigger to result, plus what happens when something fails. Skip it for small fixes and copy or style changes.
4. **Why:** one line linking the request or the Notion spec.
5. **See it:** the deploy preview link. For UI changes, before and after screenshots of the 1 to 3 changed screens, plus a short before-and-after MP4. Build the MP4 locally from the screenshots with ffmpeg (H.264, yuv420p, under 8 MB), never commit it, and attach it with `gh pr edit <number> --attach <file.mp4>`.
6. **What to check:** 2 to 3 specific things for Justin to click or try.
7. **Checks we ran (plain English):** each check as what was actually tested, then the design review points the same way. Never just a count.
8. **Data and calculations:** for every number shown, how it is calculated, and any missing, partial, or estimated data ("Missing: ...").
9. **Not included / known gaps:** what is deliberately left out or still rough.
10. **Needs your call:** choices Justin may want to weigh in on. Omit if none.
11. **Risk and undo:** one line on what could break and how to roll it back. No separate Rollback section.
12. **Test plan:** directly under Risk and undo. Every test run as a checked box with its result (`- [x] Ran X: passed, 12/12`). A test not run or not finished stays unchecked (`- [ ]`) with a note on why.

### Member-facing PRs

When a PR changes something members will notice (never admin tools, leadership-only features, analytics, internal work, or small fixes), add the `member-update` label and put this block at the very top of the description, above the headline:

```markdown
**Member-facing update (shown in Portal "What's new")**
Member update: 
Member summary: 

`Member update`: (required) is the bold headline shown in Portal "What's new" when this PR has the `member-update` label. 
`Member summary`: (optional) is one line of detail underneath it. Leave off the `member-update` label to keep a PR out of "What's new".

---
```

Fill in `Member update:` with a short headline. `Member summary:` is optional; delete that line if unused.

### UI PRs

- Always include a before-and-after video. For a brand-new page, record a walkthrough as the "after" and use the prior state (the 404 page or the parent page) as the "before". Skipping is not allowed.
- Commit up to 3 before/after screenshots under `.github/pr-assets/<pr-or-branch>/` and show them in See it.
- End the description with this 5-line Claude Code handoff block:

```
Repo: justincornetta/IPN-Member-Portal
Branch: <branch name>
Preview: <deploy preview link>
Touched files: <files changed>
Design rules or edge cases: <brand rules, tokens, states to keep>
```

- Check the change against the Vercel Web Interface Guidelines (https://github.com/vercel-labs/web-interface-guidelines/blob/main/AGENTS.md) and fix every MUST issue before handoff. Say so in Checks we ran.

### Always

- Whenever you share a PR link, include its deploy preview link in the same message.
- Do not put QA lesson suggestions in PR bodies. Propose lessons to Justin separately.
- Never merge without Justin's OK.

### Review screenshots and Slack

Save new review screenshots under `.github/pr-assets/<pr-or-branch>/`. After a push to `main`, the Slack "Screenshots for <commit>" post uploads only review media: files under `.github/pr-assets/` or `qa/` (not QA fixtures or page art in `qa/*/assets/` or `qa/*/fixtures/`), screenshots under `docs/<feature>/screenshots/`, review shots saved directly in `docs/<feature>/`, and review videos under `docs/`. If a commit has none, Slack gets no screenshots, never images the change happens to add.

### Automatic check

`.github/workflows/pr-format.yml` runs `scripts/check-pr-format.mjs` when a PR is opened, edited, or updated. It fails when a required heading or the deploy preview link is missing, when a PR that changes UI files (pages, components, or styles under `src/app/`, `src/components/`, or `public/`) has no screenshot or video in the description, or when the description is over 350 words (not counting code blocks or the member-facing update block).
