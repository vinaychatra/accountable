# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks and hooks caught. The review's findings are in `docs/STATUS.md`. To tell whether a mistake has happened before, read the earlier reviews in `docs/STATUS.md`.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks or a hook instead, and try it on a case it should block and a case it should allow.
3. If part of the harness itself is broken, such as a hook or a check that fails for the wrong reason, fix it the first time.
4. Remove anything out of date.
5. Add a dated entry to `docs/STATUS.md` saying what changed and why.
6. Improve this file, so that the next round makes a better change. Keep this as the last step.
