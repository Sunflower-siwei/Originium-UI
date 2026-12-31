# Verification

## Desktop integration

The Windows lab used a full local copy of OpenAI.Codex 26.1218.14179.0. The account owner signed in to the copy. The following outcomes come from the desktop run.

| Test | Observed result |
| --- | --- |
| Theme selector | Mounted beside appearance-mode and the native theme row in the actual settings page |
| Directed transitions | All 12 combinations changed the selected option and surface palette without replacing the two native rows |
| Original | Custom palette, background and meter cleared |
| Restart | The selected theme returned after a normal launch. Usage data populated again |
| Codex conversation | Visible estimates, then a matching native average from the assistant item |
| Ordinary ChatGPT | Visible estimates and an estimated average after the final element was replaced. Repeated twice after the fix |
| Account usage | The independently read allowance window matched the read-only account check. No extra window was invented |
| Geometry | The multi-line Codex composer kept its 22 px corners. The compact ChatGPT composer retained its pill geometry. User bubbles retained their original radius |
| Readability | Retested the profile and Help menus, project picker, user bubble and assistant reply after correcting colours |
| Startup | Observed a normal cold launch with Rhodes Island selected, then played all four scenes inside the real desktop shell. Each ended with the overlay removed. The three supplied local logo masks loaded |
| Reduced motion | Confirmed automatic skip when reduced motion was active. With the optional full-motion argument, both the renderer media query and shell attribute reported normal motion |
| Native model picker | The owner confirmed visible effects in Ultra and Persistent. The probe observed the native drawing surface in both slider states. No custom model-picker effect is injected |

The settings transition test invoked the layer's own radio buttons. The user opened the views and sent the sample prompts. The separate app-server test received actual incremental events and native completion metadata. No ordinary ChatGPT reply was assigned a Codex completion record. The project does not ship personal test inputs, quotas, message IDs or screenshots.

These are targeted checks on one build. Computed foreground/background samples do not cover every icon, compositing condition or accessibility requirement. Other window types, operating systems, debug transports, client releases and all combinations of account settings have not been certified.

## Windows launcher 0.4.5.1

The current-profile launcher was also used with the pinned client. ChatGPT and Codex both showed the custom theme and header, and each displayed a speed estimate during a long reply. The Windows taskbar grouping and icon changes were checked separately from the isolated LAB. These checks apply to a particular desktop configuration. Pin behaviour, DPI and appearance may differ on another Windows installation.

The public source includes a separate installer test. Run `& .\test\windows.ps1` on a supported system, optionally with `-Offline` and the verified local vocabulary. This compiles a QA build, redirects installation to `artifacts\windows-qa\mock-user` and checks the following behaviours.

- Installation validates the bundled resources and creates three local shortcuts. Repeating the same installation succeeds.
- A simulated package change and an altered stylesheet each select the stock application. The QA build records the requested fallback and never opens the client.
- Restoring twice removes the owned shortcuts and preserves an unrelated file. The QA build does not change real taskbar pins.

This test exercises the fallback decision without installing a Store update. It cannot establish compatibility with future desktop versions.

## Local tests

Run `node --test test/core.test.mjs test/desktop.test.mjs test/context.test.mjs` for protocol, data minimisation, profile, tokenizer, CSS, preferences, early startup and controller lifecycle tests. The tokenizer test skips if the local vocabulary is absent. Run `node desktop/run.cjs --check` to obtain the vocabulary and compile the renderer bundle without launching the desktop client. Adding `--offline` to this check skips the vocabulary download.

The browser fixture also verifies window centering on the title row, early loader handoff, recovery when a status message appears, and removal of the temporary logo override. In 0.4.5.2 it loads the pinned desktop activity stylesheet and checks the base and sweep colours across three custom palettes and two native colour modes. It also checks restoration of Original and excludes unrelated badges. Use the verified vocabulary to exercise both simulated streams.

In 0.4.5.3 the fixture also loads the pinned card stylesheet. It renders synthetic chart labels with and without a visual slot in each custom theme. It checks titles, values, legends, secondary labels, text selection and a nested plot against their local surfaces, including inverted fills. The test also checks explicit colours, SVG fills, code highlighting, surrounding prose and restoration of Original. Contrast measurements use the computed paint colours before the optional wallpaper overlay.

For the optional browser integration test, point `CODEX_SAMPLE` at the pinned local `webview.asar` and make the Playwright package available to Node. Run `node test/surfaces.cjs`. The fixture reads allowlisted component modules in memory, replaces platform services with test doubles and blocks external requests. It covers 12 theme switches, five widths, reattachment, stream identity, the ChatGPT final node replacement and restoration of the native UI. The motion checks cover all four previews, click and keyboard dismissal, first-keystroke handling in the editor, per-theme persistence, initially hidden shells, reduced motion, the explicit startup exception and teardown. With all three PNGs present the test checks each load event. The fixture does not sign in or contact a model.

## Optional online test

After signing in to the lab and closing it, run `node desktop/run.cjs --probe` in an empty lab test workspace. This explicitly sends one short numeric test prompt using normal account allowance. It prints numerical measurements only. The normal startup and offline tests do not run this probe.

## Context and readability in 0.4.5.4

Run `npm test` for deterministic context fixtures, including session isolation, rotation, partial records, compaction, rollback and invalid counts. The hard-link test reports a skip if the filesystem cannot create links.

The offline surface suite loads local, pinned desktop styles and synthetic content. It exercises all three custom themes against native light and dark surfaces and verifies restoration of Original. The checks cover progress highlights, nested cards, sticky table headers and group labels, code selection, placeholder contrast, menus, glass and accessibility overrides. Header and wallpaper checks vary pane geometry and window width. The context cases feed synthetic counts, switch threads, reject late replies and confirm that ChatGPT estimates contain no invented percentage. These checks do not submit a prompt or establish live compatibility with a different client build.
