# Service marks

Logos of the services named on the About page (`src/js/data/about.js`, the "Series $0" investor wall), drawn on the warm logo plate as the site draws company marks (`docs/DESIGN.md`, "Company mark"). Self-hosted, so the page never asks a third party for an image. Names and logos are trademarks of their owners, used only to name the services the site runs on (the About page carries the same note).

| File | Source | Licence of the file |
|---|---|---|
| `github.svg` | Simple Icons 16.39.0, `github`, filled `#181717` | CC0 1.0 |
| `cloudflare-workers.svg` | Simple Icons 16.39.0, `cloudflareworkers`, filled `#F38020` | CC0 1.0 |
| `supabase.svg` | Simple Icons 16.39.0, `supabase`, filled `#3FCF8E` | CC0 1.0 |
| `webassembly.svg` | Simple Icons 16.39.0, `webassembly`, filled `#654FF0` | CC0 1.0 |
| `claude.svg` | Simple Icons 16.39.0, `claude`, filled `#D97757` | CC0 1.0 |
| `antigravity.svg` | The product's own published icon (`antigravity.google/favicon.svg`, 2026-11-29), with its theme-dependent backdrop circle removed and the view box trimmed to the mark | Trademark of its owner |

Oracle's logo is not here: the About page reuses `src/brand/companies/oracle.webp` from the company logo pipeline (`scripts/content/fetch-logos.mjs`). Simple Icons no longer carries Oracle or LinkedIn; LinkedIn's monochrome mark lives in `src/js/data/credit.js`.

The sign-in buttons (`src/js/ui/auth-buttons.js`) draw Google's four-colour G (from Google's published sign-in branding guidelines, used unchanged as they require) and the same GitHub mark inline, so the dialogs need no extra request.
