# Node

Turns Reddit feedback about your product into pull requests. Built at TAMUhack 2026.

Paste a thread and Node groups the comments into bugs, feature requests and UX problems, then ranks them by upvotes and discussion. Pick one and it writes a plan, changes the code, checks it and opens a pull request on your repository. You review and merge.

## The build pipeline

1. Clone the repository into a temporary folder and make a branch.
2. Plan which files to change from the feedback and the repository structure.
3. Write the changes.
4. Run lint, type check and build. If one fails, a debugging step reads the error and tries again, up to three times.
5. Push the branch and open the pull request.

## Stack

Next.js 15, TypeScript, Supabase for auth and data, the GitHub API, and OpenRouter for the models.

| Path | What is there |
|---|---|
| `lib/reddit/` | reading threads |
| `lib/clustering/` | grouping feedback |
| `lib/openrouter/` | planning and writing code |
| `lib/jobs/` | the build pipeline |
| `lib/agent/` | the debugging step |

## Run it

```sh
cp .env.example .env.local   # add your own keys
bun install
bun run dev
```
