# Security Policy

## Supported versions

Only the latest release of MogLauncher receives security fixes. MogLauncher has
no background self-updater, so please make sure you are on the newest release
before reporting.

## Reporting a vulnerability

Please **do not** report security issues in public GitHub issues.

Use GitHub's private vulnerability reporting on the project repository
(Security → Report a vulnerability) and include:

- a description of the issue and its impact,
- steps to reproduce or a proof of concept,
- the launcher version and operating system you tested,
- any relevant logs or configuration.

You can expect an initial response within a few days. Once the issue is fixed, a
new release will be published and you will be credited in the release notes if
you wish.

## Scope notes

- MogLauncher never asks for or stores your Microsoft password; sign-in uses
  Microsoft's OAuth device/browser flow and tokens stay on your machine.
- Builds ship with no telemetry, no remote admin endpoint and no bundled
  third-party client IDs. Reports about missing or unexpected network calls are
  welcome.
