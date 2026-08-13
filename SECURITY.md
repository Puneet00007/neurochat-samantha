# Security & Safety Policy

Nanban handles some of the most sensitive conversations a person can have. There are two
kinds of "security issues" here, and we treat both as priority:

## 1. Technical vulnerabilities (privacy/data)
Examples: data leaking anywhere unintended, XSS letting injected content run, API keys
being logged, memory/chat data exposed.

## 2. Safety-response failures (user wellbeing)
Examples: crisis language not triggering the escalation protocol, the companion providing
harmful or clinical advice, anti-dependency rules failing, memory features exposing
information in unexpected ways.

## How to report

**Do NOT open a public issue for either.** Instead contact the maintainers privately:
open a [GitHub private vulnerability report](../../security/advisories/new) on this repo,
or contact the maintainer directly (see profile).

Include: what happened, steps to reproduce, what you expected, and (for safety failures)
the exact conversation inputs/outputs. Redact any real person's information.

We aim to acknowledge within **72 hours** and to fix or mitigate safety-critical failures
on an accelerated track — ahead of features.

## Our standing commitments

- Crisis-safety actions (banner shown, protocol injected) are logged **as counts, never
  content**, and reviewed regularly.
- No telemetry leaves the app by default. Ever.
- Dependencies are kept modest and auditable; the on-device path has no third-party data flow.
- Safety evaluation results are published in docs with each release.
