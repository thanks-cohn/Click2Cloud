# Independent Automation & Research Platform — Commercial Vision

## Objective
Build an independent, commercially useful, general-purpose automation, application testing and research platform atop the existing Python Research Kit. ReDown is the first demonstrated testing target, not a mandatory dependency. Both products must operate independently. Preserve the existing ability to see and interact with a real browser and desktop. Expand rather than discard working machinery. The platform should support evolving use cases without being locked to a browser, framework, provider, AI service or application.

## Product identity
The platform combines automation, observation, behavioral simulation, experimentation, verification, recovery, diagnostics and research. Developers can define experiments, run them repeatedly, compare versions, collect evidence and extend capabilities. ReDown remains an optional application-specific testing profile. Ordinary ReDown use must not require the platform.

## Proposed architecture
- Interfaces: GUI, CLI, public API and SDK, sharing compatible execution semantics.
- Universal engine: campaign execution, scheduling, timing, observation, verification, recovery, diagnostics, evidence and reporting.
- Adapters: native desktop, browser automation, application APIs, accessibility, vision and future third-party integrations.
- Profiles: application-specific actions, assertions, setup and recovery; ReDown as the first profile.
- Targets: browsers, extensions, desktop applications, mobile applications, APIs and other software as adapters become available.
- Preserve existing campaigns and evidence formats through compatible interfaces or explicit migrations.

## Public API surface
| API | Purpose |
|---|---|
| Interaction | Mouse, keyboard, clicks, typing, scrolling |
| Observation | Screenshots, browser state, windows, visible elements |
| Browser | Navigation, tabs, DOM and browser events |
| Campaign | Create, execute, pause, stop and monitor experiments |
| Timing | Fixed, randomized and custom behavioral timing; reproducible seeds |
| Verification | Developer-defined success and failure conditions |
| Diagnostics | Errors, logs and execution evidence |
| Recovery | Resume, retry and reconcile interrupted operations |
| Performance | Latency, resource consumption and responsiveness |
| Adapter | Register and discover additional automation technologies |
| Event | External subscriptions and responses to research events |
| Reporting | Export, compare and analyze experiments |

Expose independently usable capabilities where practical. Support external tools calling the platform and the platform invoking external adapters. Define versioned contracts, capability discovery, error semantics, cancellation, event ordering and evidence provenance. Choose transport and SDK details after inspecting the existing implementation; do not mandate an unnecessary network service.

## Integration opportunities
- Playwright: fast browser automation, DOM inspection and browser events.
- Selenium: cross-browser automation.
- Chrome DevTools Protocol: browser internals, network and performance inspection.
- OpenCV: visual recognition and comparison.
- PyAutoGUI: native desktop interactions.
- Appium: mobile testing.
- Windows UI Automation and AT-SPI: native accessibility inspection.
- Robot Framework: established test workflows.
- MCP: optional AI assistant and coding-agent integration.
- Future adapters: developer-defined tools, protocols and application-specific interfaces.

These are candidates, not mandatory dependencies or claims of implemented support. Preserve existing Playwright and native browser capabilities where present. No integration should unnecessarily dictate the architecture.

## Execution modes and speed
- Native: real mouse, keyboard and visible desktop interactions.
- Direct: browser or application API operations without unnecessary human-speed waits.
- Hybrid: combine native and direct operations within one experiment.
- Parallel: independent workers, sessions or isolated environments where supported.
- Behavioral: fixed, randomized and custom interaction timing.
- Custom: developer-supplied adapters.

Example: Playwright inspects hundreds of elements quickly; native interaction verifies selected elements respond correctly to actual visible gestures. Direct success must not be misrepresented as native interaction success. Record execution method and evidence for each action. Coordinate shared input, focus, tabs and session ownership; avoid simultaneous competing gestures on one desktop. Preserve cancellation, deadlines, recovery and verification. Benchmark real bottlenecks before optimization. Respect actual hardware, site, application and execution constraints without arbitrary product limits.

## Developer workflows and commercial use cases
Developers should be able to select a supported target, define actions and assertions, configure timing, run repeatable or sustained experiments, collect screenshots/errors/performance evidence, compare builds, recover interrupted work, and export results through GUI, CLI or API.
Potential use cases: website QA, e-commerce testing, extension testing, desktop and mobile testing, API testing, performance research, regression testing, usability research, accessibility testing, AI-assisted QA, visual regression, workflow automation and custom software experiments. Support authorized testing environments. Future use cases should not require central-engine rewrites merely to add an adapter.

## Permanent architectural principles
1. Independence: ReDown is optional; neither product manages the other's internal systems or recording.
2. Preserve working capabilities and historical evidence.
3. No vendor lock-in or unnecessary mandatory dependencies.
4. No arbitrary constraints; respect actual hardware, site, application and execution constraints.
5. API-first extensibility and composability.
6. Backward compatibility or explicit migration.
7. Evidence-based development; distinguish attempted, verified, uncertain and failed actions.
8. Optimize speed without sacrificing native observation and real interaction.
9. Secure extension boundaries: explicit authorization, scoped access, protected credentials and evidence, local interfaces by default where appropriate.
10. Open-ended evolution: new adapters, profiles, assertions and execution modes can expand atop the initial foundation.

## Foundation and implementation approach
Existing foundation includes browser observation, native input, navigation, scrolling, screenshot evidence, campaign construction, seeded timing, diagnostics and recovery. Some logic remains ReDown-specific; general-purpose independence is not yet established. Inspect actual source and map reusable versus target-specific components before implementation. Extract incrementally, preserve a pinned known-good baseline, test compatibility and demonstrate at least one unrelated application without ReDown installed. Validate native/direct/hybrid behavior and independent external API integration before claiming support. Do not authorize a wholesale rewrite merely to achieve independence.

## Commercial direction
Treat the automation platform and ReDown as separate products with separate release acceptance criteria, packaging, documentation and potential licensing. The platform's value is its reusable research engine and extensible integrations, not dependence on ReDown. Maintain the public deployment checklist in milestones/ and revise release gates explicitly as product scope is agreed.

This document records the vision, not a completed implementation or authorization to change application code. Exact API contracts, transports, packaging, performance targets, adapter priorities and commercial terms remain to be determined through source inspection and evidence.
