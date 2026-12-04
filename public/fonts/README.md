# Self-hosted brand fonts

Fayframe uses these Open Font License (OFL) fonts locally so Vercel
`next build` does not call Google Fonts at compile time.

| Family | File | Axis | CSS variable | Source |
|--------|------|------|--------------|--------|
| Syne | `syne/Syne-Variable.ttf` | wght 400–800 | `--font-ff-display` | [google/fonts ofl/syne](https://github.com/google/fonts/tree/main/ofl/syne) |
| Figtree | `figtree/Figtree-Variable.ttf` | wght 300–900 | `--font-ff-body` | [google/fonts ofl/figtree](https://github.com/google/fonts/tree/main/ofl/figtree) |

Each family folder includes the upstream `OFL.txt`.

Configured in `app/layout.tsx` via `next/font/local` with `display: "swap"`.
