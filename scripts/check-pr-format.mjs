#!/usr/bin/env node
// Checks that a pull request description follows the PR documentation format
// (AGENTS.md, "Pull requests"). Prints a plain list of what is missing and
// exits 1 when something is missing. Uses only the GitHub token.
//
// In GitHub Actions: reads the pull request from GITHUB_EVENT_PATH and lists
// its changed files with the GitHub API (GITHUB_TOKEN, GITHUB_REPOSITORY).
// Locally: node scripts/check-pr-format.mjs --body body.md --files files.txt
//   body.md is the PR description; files.txt is one changed path per line.
import { readFileSync } from "node:fs";

const MAX_WORDS = 350;

// Required section headings. "How it works" and "Needs your call" are not
// required: the first applies only to new workflows, the second is omitted
// when there is nothing to decide.
const REQUIRED_HEADINGS = [
  "What changed",
  "Why",
  "See it",
  "What to check",
  "Checks we ran",
  "Data and calculations",
  "Not included",
  "Risk and undo",
  "Test plan",
];

// Files that change what a visitor sees. A PR that touches one of these is a
// UI PR and needs a screenshot or video in its description.
const UI_FILE = (f) =>
  (/^src\/(app|components)\//.test(f) && /\.(tsx|jsx|css|scss)$/i.test(f)) ||
  (/^src\//.test(f) && /\.css$/i.test(f)) ||
  (/^public\//.test(f) && /\.(html?|css)$/i.test(f));

const args = process.argv.slice(2);
const arg = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

async function loadPullRequest() {
  if (arg("--body")) {
    const filesPath = arg("--files");
    return {
      body: readFileSync(arg("--body"), "utf8"),
      files: filesPath ? readFileSync(filesPath, "utf8").split("\n").filter(Boolean) : [],
    };
  }
  const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  const pr = event.pull_request;
  const files = [];
  for (let page = 1; ; page++) {
    const res = await fetch(
      `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/pulls/${pr.number}/files?per_page=100&page=${page}`,
      {
        headers: {
          Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
          Accept: "application/vnd.github+json",
        },
      },
    );
    if (!res.ok) throw new Error(`Could not list PR files: HTTP ${res.status}`);
    const batch = await res.json();
    files.push(...batch.map((f) => f.filename));
    if (batch.length < 100) break;
  }
  return { body: pr.body ?? "", files };
}

const escape = (s) => s.replace(/[.*+?^$\{\}()|[\]\\]/g, "$&");

// A heading line such as "### Why", "**Why**" or "Why:" (optionally followed
// by more words, e.g. "Not included / known gaps").
function hasHeading(body, name) {
  const re = new RegExp(
    `^[ \\t]*(?:#{1,6}[ \\t]*)?(?:\\*\\*|__)?[ \\t]*${escape(name)}(?![A-Za-z])`,
    "im",
  );
  return re.test(body);
}

function stripForWordCount(body) {
  let text = body.replace(/\r/g, "");
  // Member Portal "What's new" header: from its bold heading through the --- line.
  text = text.replace(
    /\*\*Member-facing update \(shown in Portal "What's new"\)\*\*[\s\S]*?(?:^---[ \t]*$|(?![\s\S]))/m,
    "",
  );
  // Fenced code blocks, including the Claude Code handoff block.
  text = text.replace(/^[ \t]*(```|~~~)[\s\S]*?^[ \t]*\1[ \t]*$/gm, "");
  // Link and image targets, and HTML tags, are not words.
  text = text.replace(/(!?\[[^\]]*\])\([^)]*\)/g, "$1").replace(/<[^>]+>/g, " ");
  return text;
}

const wordCount = (text) => text.split(/\s+/).filter((w) => /[A-Za-z0-9]/.test(w)).length;

const hasPreviewLink = (body) => /https:\/\/deploy-preview-\d+--[^\s)>"'\]]+/i.test(body);

const hasVisual = (body) =>
  /!\[[^\]]*\]\(/.test(body) ||
  /<(img|video)\b/i.test(body) ||
  /https:\/\/github\.com\/user-attachments\/assets\//i.test(body) ||
  /https:\/\/(?:private-)?user-images\.githubusercontent\.com\//i.test(body) ||
  /\.(?:png|jpe?g|gif|webp|mp4|mov|webm)(?:[?#][^\s)>"'\]]*)?(?=[\s)>"'\]]|$)/i.test(body);

const { body, files } = await loadPullRequest();
const problems = [];

for (const h of REQUIRED_HEADINGS) {
  if (!hasHeading(body, h)) problems.push(`Missing the "${h}" heading.`);
}
if (!hasPreviewLink(body)) {
  problems.push("Missing the deploy preview link (a https://deploy-preview-<number>--... URL).");
}
const uiFiles = files.filter((f) => UI_FILE(f));
if (uiFiles.length > 0 && !hasVisual(body)) {
  problems.push(
    `This PR changes UI files (for example ${uiFiles[0]}), but the description has no screenshot or video.`,
  );
}
const words = wordCount(stripForWordCount(body));
if (words > MAX_WORDS) {
  problems.push(`The description is ${words} words. Keep it to about 150 to 250 words (${MAX_WORDS} at most).`);
}

if (problems.length === 0) {
  console.log(`PR format check passed (${words} words${uiFiles.length ? ", UI change" : ""}).`);
} else {
  console.log("PR format check failed. Fix these in the PR description:");
  for (const p of problems) console.log(`- ${p}`);
  console.log('The template is in .github/pull_request_template.md and AGENTS.md ("Pull requests").');
  process.exitCode = 1;
}
