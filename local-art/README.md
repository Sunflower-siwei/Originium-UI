# Local artwork

This directory is private by default. Only this file is tracked.

Supply your own WebP images up to 2.5 MB each. The layer reads only these exact names. It never fetches game artwork or loads remote style sheets.

| Theme | Wallpaper | Emblem | Optional overlay |
| --- | --- | --- | --- |
| Rhodes Island | `ri.webp` | `ri-mark.webp` | |
| Rhine Lab | `rl.webp` | `rl-mark.webp` | |
| Endfield Industries | `ef.webp` | `ef-mark.webp` | `contours.webp`, `ship.webp` |

The launcher can download the [o200k_base token vocabulary](https://openaipublic.blob.core.windows.net/encodings/o200k_base.tiktoken) directly from OpenAI. A local copy named `o200k_base.tiktoken` with SHA-256 `446a9538cb6c348e3516120d7c08b09f57c36495e2acfffe59a5bf8b0cfb1a2d` also works.

To import files from the earlier private UI lab, copy the listed WebP files from its assets directory. Do not copy the entire directory, account snapshots or any conversation bindings. Its `ranks.txt` is the same table when the hash matches.
