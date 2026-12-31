# Local artwork

This directory is private by default. Only this file is tracked.

LAB and the offline preview use the local files directly. The Windows launcher build omits artwork unless you pass `-WithLocalArt` to `windows/build.ps1`. That flag embeds the matching files in your local executable. Keep that executable and any generated previews private. The wallpaper and emblem have independent switches and intensity controls.

Supply your own WebP images up to 2.5 MB each. The layer reads only these exact names. It never fetches game artwork or loads remote style sheets.

| Theme | Wallpaper | Emblem | Optional overlay |
| --- | --- | --- | --- |
| Rhodes Island | `ri.webp` | `ri-mark.webp` | |
| Rhine Lab | `rl.webp` | `rl-mark.webp` | |
| Endfield Industries | `ef.webp` | `ef-mark.webp` | `contours.webp`, `ship.webp` |

## Optional startup marks

Place transparent, non-indexed RGBA or grayscale-alpha PNGs in this folder. Each file can be up to 1 MiB and 2048 × 2048. Supply artwork you are permitted to use. Only the alpha channel is used for the mark. The theme provides the colour. Missing images leave the built-in geometric symbols intact.

| Theme | File | Suggested shape |
| --- | --- | --- |
| Rhodes Island | `ri-startup.png` | Square |
| Rhine Lab | `rl-startup.png` | Wide |
| Endfield Industries | `ef-startup.png` | Nearly square, rendered in white |
| Endfield Chinese wordmark | `ef-wordmark.png` | A single 338:65 horizontal strip or a 972 × 228 sheet with a Chinese title in its upper 186 px |

The Endfield mark and title are independent. The title window aligns to the top of the supplied PNG. The English caption is typeset below it. If the PNG is absent the built-in Chinese text is used.

These files are separate from the wallpaper and emblem settings. Both the desktop and the offline preview generator use them. The gallery embeds the PNG files in full. Keep generated pages with personal marks private.

## Tokenizer

The launcher can download the [o200k_base token vocabulary](https://openaipublic.blob.core.windows.net/encodings/o200k_base.tiktoken) directly from OpenAI. A local copy named `o200k_base.tiktoken` with SHA-256 `446a9538cb6c348e3516120d7c08b09f57c36495e2acfffe59a5bf8b0cfb1a2d` also works.

Copy only the listed assets and the verified vocabulary. Never include account snapshots or conversation data.
