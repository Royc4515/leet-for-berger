# About Page Research References

Research for the Leet-For-Berger About page (`docs/archive/ABOUT_PLAN.md`). Captured 2026-11-29 with headless Chrome (`1440x2400`) plus full-page copy audits across **20+ live About pages** in three groups: coding-practice competitors, high-craft tech startups, and classic enterprise mega-corporations. Screenshots stay in the session scratchpad and are not committed (no third-party images in the repository, matching `docs/research/DESIGN_REFERENCES.md`).

**Originality rule.** References are for structural, typographic, and narrative principles only. Nothing copies another site's layout, illustration, icons, colours, logos, or copy.

---

## 1. Coding practice and interview prep competitors

| Site | URL | What works | What fails | Principle we adapt |
|---|---|---|---|---|
| **CodeCrafters** | `codecrafters.io/about` | Dark architectural grid, crisp 3-column proof bar right below the hero, and 4 ultra-punchy 1-line convictions styled as code-native pills (`< If it feels easy, you're not learning. >`). | Feels slightly austere and low on warmth/humor. | Short, opinionated 1-line beliefs dressed in our own product metaphor (Atlas hex marks). |
| **Boot.dev** | `boot.dev/about` | Authentic personal founder origin story (*"All the learning platforms had the same corporate/polished vibe"*), bold numbered beliefs, playful theme switch (`Dark / Masochist / System`). | Single narrow column of heavy prose (reads like a long blog post with no visual breaks or interaction). | Keep the real founder voice and opinionated beliefs, wrapped in scannable editorial layout and interactive proof. |
| **Exercism** | `exercism.org/about` | Clear human mission (*"without ever feeling lost or stupid"*), 1-2-3 numbered Purpose cards, subtle hex texture. | Soft nonprofit illustration style does not feel like a sharp modern dev tool. | Human clarity paired with Atlas dark graphite, warm paper light mode, and amber/green hexes. |
| **roadmap.sh** | `roadmap.sh/about` | Direct solo-creator intro, transparent tech stack and forward plans, big community counters. | Feels like a plain FAQ page cluttered by a loud Black Friday banner and cookie consent popup. | Transparent solo-builder voice and clear forward vision without promotional clutter or cookie walls. |
| **Codewars** | `codewars.com/about` | Short tagline. | One paragraph plus a giant raw leaderboard table; almost zero company story. | Huge differentiation opening: competitors neglect storytelling. |
| **Interview Cake** | `interviewcake.com/about` | Confident first-person voice. | Aggressive email-capture funnel, dated stock vector graphics, feels like an old course sales page. | Anti-pattern: zero email popups, zero stock illustrations, zero sales-funnel feel. |
| **HackerRank** | `hackerrank.com/about-us/` *(headless Chrome blocked by Akamai; full copy audited)* | Clear chronological timeline. | Peak enterprise HR boilerplate (*"Truly, madly, deeply care"*, *"Play for the front of your jersey"*, *"Be the captain"*, Series A-D press releases). | Fuel for our self-aware corporate satire toggle. |
| **LeetCode / NeetCode** | `leetcode.com/about/` (403) / `neetcode.io` (no dedicated About page) | Market defaults for problem volume / lists. | Essentially invisible human identity or accessible story page. | An authentic, memorable About page immediately distinguishes Leet-For-Berger. |

---

## 2. Best-in-class tech startups and developer tools

| Site | URL | Signature craft pattern | Why it works | Principle we adapt |
|---|---|---|---|---|
| **Linear** | `linear.app/about` | **Asymmetric 2-column editorial split**: short bold heading on one side, bright lead paragraph + muted supporting copy on the other. | Eliminates wall-of-text fatigue; feels calm, deliberate, and high-craft. | Use asymmetric 2-column split for Origin and Vision (mirrors naturally in RTL with logical CSS). |
| **Resend** | `resend.com/about` | **Highlighted-phrase scanning** in "Our story" (bright `--text` phrases inside muted prose) + **product-native metaphor** (beliefs styled as email memos). | A reader grasps the entire arc in 3 seconds, and the page looks unmistakably like the product itself. | Highlighted `em` phrases rendered via `h()` (no `innerHTML`) + live interactive **15-hex judge preview** as our product metaphor. |
| **PostHog** | `posthog.com/about` | Fearless anti-corporate humor (*"If it gives you the ick, you know it gives us the ick too"*), **"PostHog vs. The Industry"** comparison card, even a funny cookie notice. | Humor works because it is grounded in real product choices that reject annoying industry habits. | **"Us vs. the usual grind"** comparison card + self-aware corporate satire backed by real `$0` engineering. |
| **Vercel** | `vercel.com/about` | Asymmetric hero (headline start, summary + single CTA end), 3 mono-eyebrow pillars, clean monochrome **"Backed by incredible investors"** grid. | Breathing room, sharp developer tone, unmistakable visual hierarchy. | Asymmetric hero + **parodying the universal startup investor wall** (`Series $0`). |
| **Supabase** | `supabase.com/company` | 4 large scannable community metrics directly beneath the hero + monochrome backers wall. | Instant proof of scale without reading a paragraph. | Live Fast Facts pulled dynamically from the catalog directly under the hero. |
| **Stripe** | `stripe.com/about` | Editorial restraint + clean hairline-separated closing action rows (`Have a question? -> ...`). | Respectful, high-utility page exit with zero banner noise. | 4 hairline closing action rows (`Explore the map`, `Practice by company`, `Try the daily challenge`, `View on GitHub`). |
| **Fly.io** | `fly.io/about/` | Grounded, unpretentious developer voice (*"We've been hammering on this thing since 2017, and we think it's pretty great."*). | Sounds like an engineer wrote it, not PR. | Keep human builder cadence even while stating an ambitious vision. |

---

## 3. Enterprise mega-corporations ("corporate-corporate" benchmark)

Audited: **IBM** (`ibm.com/about`), **Oracle** (`oracle.com/corporate/`), **Accenture** (`accenture.com/us-en/about/company-index`), **Meta** (`about.meta.com/company-info/`), **Google** (`about.google/`), **NVIDIA** (`nvidia.com/en-us/about-nvidia/`), and **Salesforce** copy (`salesforce.com/company/about-us/`). *(Microsoft, Cisco, and SAP returned 403 to automated probes and were left untouched.)*

| Corporation | Structural craft worth adopting | Classic corporate trope to avoid or parody |
|---|---|---|
| **IBM** | **Clean typographic Fast Facts** (`265,000+`, `590+`) with zero card borders; **interactive accordion paired with a single visual stage**; era-tabbed timeline. | *"Turn complexity into advantage with software that is hybrid, open and responsible by design"*, *"Client Zero"*, and a giant bottom cookie bar. |
| **Oracle** | Clear chronological timeline with bold years; clean two-column scale/innovation facts. | Interchangeable mission statement (*"unlock endless possibilities"*), `$110B` M&A bragging, and 6 mandatory corporate portal tiles (`Investor relations`, `Leadership`, `Newsroom`, `Corporate responsibility`). *(Extra irony: Leet-For-Berger's 5-language runner lives on Oracle Always Free.)* |
| **Accenture** | Crisp high-contrast dark accordion rows with `+` controls and hairline dividers. | Peak corporate buzzword density: *"360° value for all our stakeholders"*, *"Making reinvention real"*. |
| **Meta** | Expandable `+` principle rows paired with a visual keeps dense content calm. | Generic mission line + smiling stock-style group hug photo. |
| **Google** | Balanced 3-card gateway row with crisp `↗` corner arrows. | Reads like a press-release hub rather than a human story. |
| **NVIDIA** | Confident, chapter-by-chapter vision narrative + crisp founder quote (*"The mission is boss."*). | Full-screen cookie consent modal blocking 100% of the viewport on arrival. |
| **Salesforce** | Clear core-value taxonomy. | Hundreds of megamenu links, *"Agentic Enterprise"*, *"CRM + AI + Data + Trust"*. |

---

## 4. Synthesis: what this research unlocks for Leet-For-Berger

### Structural craft we adopt (100% on Atlas tokens)
1. **Asymmetric Hero + Product-Native Interactive Widget** (Vercel + Resend): bold vision headline, 1 primary CTA (`Explore the map`), and an interactive **15-hex judge preview** that animates 5 visible + 10 hidden tests into `Accepted · 15 / 15` (and displays the visitor's real solved hex count from `store`).
2. **Dynamic Typographic Fast Facts** (IBM + Supabase): live metrics fed from the catalog (`availableEntries()`, `TOPICS`, `company-loader`, `QUIZ_INDEX`), never stale hardcoded copy.
3. **Asymmetric 2-Column Origin & Vision with Highlighted Key Phrases** (Linear + Resend + Boot.dev): tells the real Berger origin story and ambitious forward vision cleanly in 3-second scan mode.
4. **Interactive Under-the-Hood Showcase** (IBM + Meta): 4 Atlas segmented/accordion tabs paired with a clean visual flow for the 15-case Worker judge, zero-bundler architecture, 8-language CI runner, and continuous SVG map.
5. **Real Milestones + Culture / Easter Eggs + Builder Card + Hairline Closing Rows** (Oracle/IBM + roadmap.sh + Stripe): real ADR milestones, the true `Shuvat Light Pink` and `Dark Berger` stories, Roy Carmelli's official `credit.js` links, and 4 hairline exit rows.

### Four exact corporate/startup clichés we satirize
1. **"360° Value / Unlock Endless Possibilities"** (Accenture / Oracle / IBM / HackerRank) -> an interactive **`Plain talk` / `Enterprise 360°`** (`תכל'ס` / `תאגיד 360°`) segmented switch that flips both the Fast Facts and the 4 Beliefs into razor-sharp corporate buzzword parody.
2. **"Backed by Incredible Investors" + "Investor Relations"** (seen on 5 of 7 top startups + Oracle) -> a deadpan monochrome **`Investor Relations (Series $0)`** wall featuring GitHub Pages, Oracle Always Free (*"no $110B acquisition required"*), Cloudflare Workers, Supabase Free Tier, Web Workers & WASM, and **Claude Code & Antigravity** (*"sponsored by personal AI subscriptions"*).
3. **"265,000 Employees Across 175 Countries"** (IBM / Oracle) -> flips in `Enterprise 360°` mode to `1 full-time headcount across 1 country (plus your browser tab)` and `$0 total M&A spend since founding`.
4. **"Full-Screen Cookie Walls"** (NVIDIA / IBM / Accenture / Google) -> zero popups, plus a cheeky nod in the metrics and Easter Eggs (`0 ads, 0 analytics, 0 consent modals blocking your screen`).

---

## Dribbble

Studied `https://dribbble.com/tags/about-us-page` on 2026-11-29 before implementing Part 3, to elevate craft above `docs/research/about-prototype-v2.html` while staying 100% on Atlas tokens and original geometry (no copied layouts, imagery, icons, colours, or copy).

| Shot | URL | What it does well | What we take |
|---|---|---|---|
| **DC / About Cast** (LAIN) | `https://dribbble.com/shots/24974265-DC-Futuristic-Modern-Minimal-Metal-Portfolio-Website-About-Us` | Architectural dark minimalism with extreme display-to-micro typographic scale contrast and generous breathing room around the focal surface. | Sharper display/micro scale contrast in `#hero` with a quiet hairline rule separating the headline band from the lead + floating Judge card so the live hex field breathes. |
| **EternaCloud About Us** (tubik) | `https://dribbble.com/shots/26678980-About-Us-Page-Design-for-EternaCloud` | Luminous halo framing a dark vision section and subtle geometric texture tucked into the upper corner of principle cards. | Refined radial halo ring on the Vision card (`color-mix` from `--accent-glow` and `--accent-line`) plus quiet Atlas hex/grid corner marks across the Bento principle cards. |
| **Coworking Space About Us** (Taufiq Anshori / SLAB) | `https://dribbble.com/shots/24690175-Coworking-Space-About-Us-Page` | Disciplined hairline-separated tabular metrics and calm warm-paper contrast that reads with editorial clarity in light mode. | Subtle `01` to `06` micro-indices and crisp hairline cells in `#facts`, plus tuned warm-paper surface opacity on the hero scrim and glass Judge card in `[data-theme='light']`. |
| **Matsuda Our Story** (LAIN) | `https://dribbble.com/shots/26032667-Matsuda-Contemporary-Luxury-Eyewear-Website-Our-Story-Page` | Bold chronological milestone numerals anchored cleanly to a crisp horizontal datum line for instant 5-stop scanning. | Exact geometric alignment of the `#history` datum line through every hex node (computed from fixed numeral-row height, not a fragile pixel guess) and an amber lamp halo on the latest stop (`05`). |
| **Valence Capital** (LAIN) | `https://dribbble.com/shots/27058874-VC-Minimalist-Clean-Venture-Capital-Investor-Website-UI-Design` | Quiet institutional strip paired with generously spaced numbered thesis rows (`01`, `02`, `03`) separated by sharp hairlines. | Tighter tabular index/title/tag alignment and subtle active-edge highlight on the `#backing` `Under the hood` `<details>` rows, pairing the `Series $0` parody strip with Atlas's `--logo-plate` service marks. |

