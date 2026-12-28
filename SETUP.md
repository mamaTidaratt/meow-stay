# Setup

## 1. Install (once)
Git, Node.js 22, GitHub CLI (`gh`), VS Code with the Claude Code extension. Use Git Bash on Windows.

## 2. Repo and board
    git config --global user.name "Your Name"
    git config --global user.email "you@example.com"
    gh auth login
    gh auth setup-git
    gh auth refresh -s project,workflow
    ./setup.sh

## 3. In the GitHub website
- Project > Status field: New Requirement, Ready for Dev, In Progress, In Review, Testing, Done
- Project > Workflows: auto-add issues from the repo, and set status when a pull request is merged or an item is closed

## 4. AI summary of requirements (optional)
Never put customer or company data in issues: Gemini's free tier may use it to improve Google products.
- Create a Gemini API key, then run `gh secret set GEMINI_API_KEY` and paste it at the prompt
- `gh variable set GEMINI_MODEL` with a model name that your Google AI Studio account lists for the free tier

## 5. Publish the web app
Cloudflare Pages > connect the Git repo. No build command. Output directory: `app`.
The staff screen has no login and data stays in each browser. Demo use only.

## Not set up yet
Shared database (db/schema.sql exists, the app is not connected to it), staff login, LINE.
