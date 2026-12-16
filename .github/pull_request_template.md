<!-- Member-facing PRs only: keep the block below and add the member-update label. Otherwise delete the block. -->
**Member-facing update (shown in Portal "What's new")**
Member update: 
Member summary: 

`Member update`: (required) is the bold headline shown in Portal "What's new" when this PR has the `member-update` label. 
`Member summary`: (optional) is one line of detail underneath it. Leave off the `member-update` label to keep a PR out of "What's new".

---

One plain-language line saying what changed.

### What changed
- What a user would notice (2 to 4 bullets).

### How it works
Only for new workflows, integrations, automations, or pipelines: 3 to 6 steps from trigger to result, plus what happens on failure. Otherwise delete this section.

### Why
One line linking the request or the Notion spec.

### See it
- Deploy preview: <https://deploy-preview-PR_NUMBER--ipn-member-portal.netlify.app/>
- UI changes: up to 3 before/after screenshots, plus the before-and-after MP4 attached with `gh pr edit --attach` (never committed).

### What to check
1. Two or three specific things to click or try.

### Checks we ran (plain English)
- Each check as what was actually tested, then the design review points the same way.

### Data and calculations
- How each number shown is calculated, and any missing data ("Missing: ..."). Write "No numbers shown." if none.

### Not included / known gaps
- What is deliberately left out or still rough.

### Needs your call
- Choices to weigh in on. Delete this section if none.

### Risk and undo
One line on what could break and how to roll it back.

### Test plan
- [x] Ran <test>: <result>
- [ ] <test not run>: <why>
