# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and plan.md:** the change does what `docs/spec.md` and the current change's `docs/changes/<branch name>/plan.md` say, with nothing missing and nothing extra. The two docs agree with each other: a figure or a behaviour stated in both is the same in both, and the tests check the spec's figure.
- **Described by spec.md:** flag any code that `docs/spec.md` doesn't describe, such as behaviour, a screen or an endpoint added without updating the spec.
- **Follows STANDARDS.md:** the code follows the coding guidelines in `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.

## After the review

Whoever fixes the findings adds them to `docs/STATUS.md`, each with what was done about it, even when nothing needed fixing. `docs/IMPROVE.md` reads them from there.