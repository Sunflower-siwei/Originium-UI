# Architecture

## Desktop

The launcher verifies a pinned Windows build and copies it into a dedicated directory under the project. It passes separate desktop user data, home, browser, SQLite and temporary paths to the child. It does not modify ASAR files, register a protocol handler or attach to an existing process. The copy is an unpackaged Windows process, so Store updates, Windows App SDK dependencies and other integrations may differ from an installed package.

The parent owns a Chromium debugging pipe inherited by that child. There is no HTTP listener for the layer. Only the top-level local `app://-/index.html` shell qualifies for the isolated JavaScript world. No extension is installed into a browser. This is powerful local instrumentation. A malicious change to the launcher could misuse its access, so review a trusted copy and avoid running unreviewed forks with a signed-in account.

## Interface

The interface picker mounts beside the original appearance rows. A DOM observer handles remounts and an isolated shadow root keeps picker styles local. Selecting Original clears the theme attributes. Each theme preserves native composer and prompt geometry. The lab marker remains so it is always possible to identify the separate profile.

## Measurements

1. With Token speed enabled, the renderer observes the latest visible assistant response. It does not estimate from an entire context window or a whole assistant turn. The view updates on a one-second timer. Background suspension can interrupt it.
2. Codex completion records in the copy's recent rollout files supply message timings and content token totals. A SHA-256 digest of the thread, turn and item keys must match the visible response. A record from another conversation cannot finalize the active meter.
3. ChatGPT can change the DOM element and search-unit key while committing the final reply. The tracker reconciles the active conversation and visible content before showing EST AVG. A visible estimate depends on rendering, Markdown and tokenizer behaviour.
4. With Usage limit enabled, an independent `account/rateLimits/read` call normally runs every three minutes and the isolated rollout reader can supply newer values between reads. Windows are displayed as remaining percentages. A stale or expired window is withheld. The interface does not deduct quotas by itself.
5. The optional protocol test creates its own ephemeral thread. That stream is separate from a conversation already open in a different client. No background prompt is submitted by the normal launcher.

The registration and rendering structures are version-specific. This project does not claim an official desktop extension API.

## References

- [Appearance settings](https://learn.chatgpt.com/docs/app/settings#appearance)
- [Chat and Work](https://learn.chatgpt.com/docs/whats-new/chat-and-work)
- [Codex App Server](https://learn.chatgpt.com/docs/app-server)
- [OpenAI tiktoken](https://github.com/openai/tiktoken) and the [MIT notice](../assets/tiktoken-license.txt)
- [Barlow Condensed](https://fonts.google.com/specimen/Barlow+Condensed) and [Outfit](https://fonts.google.com/specimen/Outfit) with [font notices](../assets/licenses.txt)

The project also benefited from reading [CodexPlusPlus](https://github.com/BigPizzaV3/CodexPlusPlus), [Endfield theme](https://github.com/lannokaede/codex-theme-endfield), [Rhine Lab theme](https://github.com/Galaxy-2001/Rhine-Lab-Codex-Theme) and [Codex Desktop Usage Monitor](https://github.com/JiaYang-BUAA/Codex-Desktop-Usage-Monitor-Windows). The launcher does not install or execute these projects.
