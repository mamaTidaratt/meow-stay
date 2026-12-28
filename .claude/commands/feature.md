---
description: Run one issue through the whole team
argument-hint: issue number
---
Take issue #$ARGUMENTS through these steps, one subagent at a time, passing each a short summary of the previous result.
1. ba: draft the requirement. STOP for my approval.
2. uiux: only if a screen changes. STOP for my approval.
3. dev: create a branch, tests first, implement.
4. qa: check the acceptance criteria. On failure return to dev, at most twice, then STOP.
5. reviewer: review the diff. On a serious finding return to dev once.
6. Show me the summary. After I agree, commit, push and open a PR with "Closes #$ARGUMENTS".
Never merge. I merge on GitHub.
