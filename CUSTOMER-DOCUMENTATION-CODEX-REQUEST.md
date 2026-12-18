# CUSTOMER DOCUMENTATION — COMPLETE CLI OPERATING MANUAL

Repository: thanks-cohn/Click2Cloud
Target branch: documentation-for-customers
Implementation baseline: real-user at 7e0dc0ef04982250803cdcb3a10637277b80bef8

## Objective
Create a comprehensive, accurate, standalone customer-facing documentation library for the entire Python research application and CLI, including randomized interaction pacing. A customer unfamiliar with the source should be able to operate the application using these documents alone.

## Directory and required documents
Create documentation-for-customers/ at the repository root. Place all newly generated customer documentation inside it.
- README.md — master index linking every document.
- 01-GETTING-STARTED.md — installation, dependencies, browser preparation, provider authentication, configuration and first campaign.
- 02-COMPLETE-CLI-REFERENCE.md — exhaustive reference of every implemented command, subcommand, flag, alias, argument, default, accepted value, unit and applicable limitation.
- 03-CAMPAIGN-BUILDING.md — campaign construction, global/local flags, inheritance, multiple destinations, repetitions, duration, sequencing and flag combinations.
- 04-WORKING-COMMANDS.md — complete executable copy-and-paste commands covering every supported feature and meaningful combination.
- 05-REAL-USER-SIMULATION.md — randomized interaction pacing, min/max delays, fractional seconds, fixed timing, seeds and mixed behavioral patterns in one campaign.
- 06-SCREENSHOTS-AND-DOWNLOADS.md — supported acquisition methods, screenshot modes, destinations and combinations.
- 07-GUI-OPERATION.md — every implemented GUI control, purpose, CLI equivalent where applicable, and campaign construction and execution.
- 08-REPORTS-AND-VERIFICATION.md — report locations, exported artifacts, timing evidence, delivery verification, failures, incomplete operations and interpretation.
- 09-TROUBLESHOOTING.md — known errors, causes, recovery, browser focus, profile endpoint availability and OS differences.
- 10-QUICK-REFERENCE.md — compact cheat sheet containing every supported CLI flag and common commands.

## Source of truth
Inspect actual CLI entrypoints, argument parsers, campaign configuration and validation, execution machinery, GUI controls, existing documentation, regression tests, reporting and platform-specific behavior. Implementation is authoritative; do not rely exclusively on previous documentation. Discover all existing functionality, not just real-user additions.

## Working commands
Provide complete examples for single and multiple destinations, right-click and screenshot acquisitions, combined methods, count- and duration-based campaigns, global/local configuration, fixed and randomized timing, reproducible seeded campaigns, different timing ranges in one campaign, preview, execution, and supported recovery/reporting options. Explain what each command does and expected results. Include Windows and Linux equivalents wherever necessary, with correct working directories and shell syntax. Document prerequisites and placeholders. Only advertise supported combinations.

## Randomized interaction pacing
Document --min-delay, --max-delay, --seed, default seed 13, zero and fractional seconds, equal bounds, randomized timing between individual interactions, global/local inheritance, reproducibility, precedence with existing timing flags and behavior when omitted. Explain how to simulate fast, slow, distracted, consistent and irregular interaction pacing for authorized application testing using existing flags.

## Validation
Validate every documented command against actual CLI, using preview/parser validation where supported without live acquisition. Verify every implemented public flag is documented, every documented flag exists, defaults/units are accurate, combinations and syntax are valid, internal links resolve, platform instructions are accurate, and nonexistent functionality is not advertised. Clearly distinguish parser-validated, live-tested and untested examples. Do not fabricate successful acquisitions or test results. Live validation previously blocked at PROFILE_ENDPOINT_UNAVAILABLE; report actual current limitations. Do not expose credentials, tokens or private report contents.

## Scope and preservation
Documentation only. Do not modify execution machinery, ReDown extension, flags, defaults, provider integrations, GUI functionality or campaign behavior. No new product constraints. Report undocumented behavior, implementation defects, contradictory defaults and invalid existing examples separately rather than silently changing the application. Preserve Python/ReDown independence.

## Authorization and delivery
Full permission to inspect the repository, execute appropriate documentation validation, create requested documentation files, commit and push directly to documentation-for-customers. Keep all new customer documents inside documentation-for-customers/. Do not modify other branches, merge or force-push.
Deliver GitHub directory link, commit SHA, document count, command and flag counts, working example count, validation results, discovered inconsistencies/limitations/unresolved issues, confirmation application functionality remains untouched and remote branch contains completed documentation.
The result must be a complete standalone customer operating manual, not a development report.
