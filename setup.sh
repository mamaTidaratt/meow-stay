#!/usr/bin/env bash
# Run once, inside this folder, after: gh auth login && gh auth refresh -s project,workflow
set -euo pipefail
cd "$(dirname "$0")"
NAME="${1:-meow-stay}"
for c in git gh node; do command -v "$c" >/dev/null || { echo "Please install $c first"; exit 1; }; done
gh auth status >/dev/null
node --test test/*.test.js
[ -d .git ] || git init -b main
git add -A
git diff --cached --quiet || git commit -m "Initial Meow Stay MVP"
gh repo create "$NAME" --private --source=. --push
gh label create requirement --color 1f6f6b --description "New business requirement" --force
OWNER=$(gh api user -q .login)
NUM=$(gh project create --owner "$OWNER" --title "Meow Stay delivery" --format json -q .number)
gh project link "$NUM" --owner "$OWNER" --repo "$OWNER/$NAME"
echo "Done. Remaining manual steps are in SETUP.md"
