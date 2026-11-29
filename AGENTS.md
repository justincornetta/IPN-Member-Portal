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

Before pushing a branch, opening a PR, or requesting reviewers, show Justin the completed local changes, summarize the verification performed, and wait for explicit approval to publish. After approval, push the branch, open a PR, include a short description of what changed and why, and link the Netlify deploy preview URL when available. A second review before merging is welcome but optional; Justin decides when to merge.

Loose ownership boundaries:

- Luke: overall architecture, Supabase schema, auth, core layout.
- Justin: to be defined based on what Justin is actively building.

Luke's review is not required for any change, including Supabase schema, migrations or auth, and must not block work. Mention notable database or auth changes in the PR description so they are easy to find. If production breaks, still use a `fix/` branch and PR; flag Luke first if the issue is urgent and genuinely production-breaking.

If `main` changes while a branch is active, sync it into the branch:

```bash
git fetch origin
git merge origin/main
```
