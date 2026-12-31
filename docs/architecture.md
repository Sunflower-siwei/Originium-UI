# Architecture

## Desktop

The LAB launcher verifies a pinned Windows build and copies it into a dedicated directory under the project. It passes separate desktop user data, home, browser, SQLite and temporary paths to the child. The copy is an unpackaged Windows process, so Store updates, Windows App SDK dependencies and other integrations may differ from an installed package.

The optional Windows launcher uses the installed package and the current user's normal profile. It checks the registered Store package, the bundled runtime and its own embedded resources. The Node controller validates the execution alias, profile and application files, then checks the identity of its child before installing the UI. A failed preflight can send startup back to the official AppsFolder entry. Neither mode rewrites ASAR files, registers a protocol handler or attaches a debugging pipe to an existing process.

The installer owns a directory in local application data and three shortcuts marked with an installation identifier. Window grouping applies the shortcut identity only to a verified enhanced child. Explorer controls pinning. The launcher never edits Explorer's pin database. Restore marks the installation inactive, releases the grouping property where possible, asks Windows to remove owned pins and checks embedded file hashes before removing its code. Keep the matching restore kit in its original location. The official installation and its Store update path remain separate.

In installed mode the controller stores a small allowlist of per-theme preferences, an installation identifier and status in the enhancement directory. A locally requested diagnostic can also save numerical samples there for a limited run. Normal launches do not enable it. The renderer removes the enhancement if the controller heartbeat expires. LAB keeps its preferences in the copy's local storage.

The parent owns a Chromium debugging pipe inherited by that child. There is no HTTP listener for the layer. Only the top-level local `app://-/index.html` shell qualifies for the isolated JavaScript world. No extension is installed into a browser. This is powerful local instrumentation. A malicious change to the launcher could misuse its access, so review a trusted copy and avoid running unreviewed forks with a signed-in account.

## Interface

The interface picker mounts beside the original appearance rows. A DOM observer handles remounts and an isolated shadow root keeps picker styles local. Selecting Original clears the theme attributes. Each theme preserves native composer and prompt geometry. The lab marker remains so it is always possible to identify the separate profile.

Frosted glass is a per-theme opt-in for the default composer, floating menus and the dashboard. It uses the native composer surface variables. It leaves drag targets, transcripts and the dimensions of controls alone. Higher contrast and forced colours disable the effect. Header geometry is measured relative to the full window centre on the current conversation row. The header can shorten labels and omit details to avoid other controls. Returning to Original releases the title constraint and the wallpaper observers.

## Motion

The first eligible local shell can show a lightweight scene over its startup loader. Only the selected mark and relevant fonts are sent early. An existing warning, modal or password field takes priority. The overlay masks the native logo while present and hands off to the themed shell when it is ready. A click or Escape skips remaining animation. There is a watchdog for stalled loads. When the loader has already disappeared the launcher skips the scene. Theme switches do not replay it. Settings previews have their own cleanup and input handlers.

LAB follows reduced motion by default and can allow just the startup scenes. LAB with `--full-motion` and the current-profile launcher pass Chromium's `--force-prefers-no-reduced-motion` to the new process. This can affect other UI in that process, including model picker effects. The Windows preference is unchanged. Account eligibility and the selected model still determine which controls the client offers.

## Measurements

1. With Token speed enabled, the renderer observes the latest visible assistant response. It does not estimate from an entire context window or a whole assistant turn. The view updates on a one-second timer. Background suspension can interrupt it.
2. Codex completion records in the selected profile's recent rollout files supply message timings and content token totals. A SHA-256 digest of the thread, turn and item keys must match the visible response. A record from another conversation cannot finalize the active meter.
3. ChatGPT can change the DOM element and search-unit key while committing the final reply. The tracker reconciles the active conversation and visible content before showing EST AVG. A visible estimate depends on rendering, Markdown and tokenizer behaviour.
4. With Usage limit enabled, an independent `account/rateLimits/read` call normally runs every three minutes and the corresponding profile's rollout reader can supply newer values between reads. Windows are displayed as remaining percentages. A stale or expired window is withheld. The interface does not deduct quotas by itself. The wire key `codex` identifies the returned rate-limit bucket. On plans with shared usage this allowance covers eligible work across both ChatGPT and Codex.
5. Context is independent of account quota. The isolated renderer reads a percentage only from a context-labelled status icon in the main composer. With a Codex thread selected, the renderer supplies a SHA-256 digest of its ID and a numeric date hint. The controller matches that digest against local rollout filenames in nearby day folders before opening a file. A bounded tail scan of at most 2 MiB retrieves the last valid `token_count` with `last_token_usage.total_tokens` and `model_context_window`. The cumulative total would count multiple requests. The controller returns the digest and the two numbers. Compaction or rollback invalidates a previous reading. A conflicting native percentage takes priority. The lookup stops when Context is disabled.
6. For an ordinary ChatGPT conversation without a native reading, EST counts the user and assistant text mounted in the active view. It excludes draft, navigation, hidden and tool elements. It processes long rows in small increments, caches counts against DOM nodes, and discards those counts on invalidation or removal. The displayed estimate can change with the loaded history. No model limit is inferred. Neither new measurement issues an API request or writes conversation text to disk.
7. The optional protocol test creates its own ephemeral thread. That stream is separate from a conversation already open in a different client. No background prompt is submitted by the normal launcher.

The registration and rendering structures are version-specific. This project does not claim an official desktop extension API.

## References

- [Appearance settings](https://learn.chatgpt.com/docs/app/settings#appearance)
- [Chat and Work](https://learn.chatgpt.com/docs/whats-new/chat-and-work)
- [Shared usage limits](https://help.openai.com/en/articles/20001625-understanding-chatgpt-and-codex-shared-usage-limits)
- [Chromium motion switches](https://chromium.googlesource.com/chromium/src.git/+/refs/tags/142.0.7444.103/ui/gfx/switches.cc)
- [Codex glyph from LobeHub Icons](https://github.com/lobehub/lobe-icons) with its [MIT notice](../assets/licenses.txt)
- [Codex App Server](https://learn.chatgpt.com/docs/app-server)
- [OpenAI tiktoken](https://github.com/openai/tiktoken) and the [MIT notice](../assets/tiktoken-license.txt)
- [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) and [Outfit](https://fonts.google.com/specimen/Outfit) with [font notices](../assets/licenses.txt)

The project also benefited from reading [CodexPlusPlus](https://github.com/BigPizzaV3/CodexPlusPlus), [Endfield theme](https://github.com/lannokaede/codex-theme-endfield), [Rhine Lab theme](https://github.com/Galaxy-2001/Rhine-Lab-Codex-Theme) and [Codex Desktop Usage Monitor](https://github.com/JiaYang-BUAA/Codex-Desktop-Usage-Monitor-Windows). The launcher does not install or execute these projects.
