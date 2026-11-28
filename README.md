# ioline

The marketing site for the ioline plugin suite: voxline, humline, sightline, breathline, timeline
and glitchline.

Plain HTML, CSS and JS, with no build step. Cloudflare Pages serves the repository root as is:

- **Build command:** none
- **Build output directory:** `/`

## Donations

Donation settings live in the `DONATE` block at the top of [`js/site.js`](js/site.js). Leave a value
empty to turn that method off. With one method set, "Chip in" goes straight to it. With both, a small
dialog asks which to use.

### Venmo (on)

`venmo: "invot"`. Each button opens `venmo.com/invot?txn=pay` with the amount ($2, or $10 for the
suite) and a note such as `ioline: voxline` already filled in. Venmo only works for US accounts.

### Stripe, for cards (off until you add links)

Cards, Apple Pay and Google Pay work from any country, with no account needed to donate. Stripe
charges 2.9% + 30¢ per payment, and nobody else takes a cut.

1. In the Stripe Dashboard, go to **Payment Links > New** and choose **Customers choose what to pay**.
   - Link 1: "Support an ioline plugin", preset amount **$2**, minimum $1.
   - Link 2: "Support the ioline suite", preset amount **$10**, minimum $1.
2. Paste both URLs into `DONATE.plugin` and `DONATE.suite` in [`js/site.js`](js/site.js), then push.
   The card option, and the lines of copy that mention it, appear once a link is set.

Each plugin's button adds `?client_reference_id=<plugin>` to the link, so every payment in the Stripe
Dashboard shows which plugin it was for.

## Adding a plugin

1. Add a tile to the `.chain` in `index.html` (copy one; set `data-plugin`, `aria-controls` and the colour).
2. Add its `<article class="stage">` panel, with screenshots in `img/` as `.webp`.
3. Add a row to the downloads list in the suite section.
4. Add its logo as a `<symbol id="mark-…">` in the sprite at the top of `index.html`.

Download links point at each repository's rolling `latest` GitHub release, so they keep working as new
builds ship. timeline and glitchline include versions in their asset filenames, so their links in
`index.html` and their `scripts/plugins.json` entries need updating when those versions change.

## Look

The approved palette is green for voxline, orange for humline, purple for sightline,
teal for breathline, blue for timeline and red for glitchline. Plugin colour tokens
live in `css/site.css`; approved standalone SVGs live in `img/icons/` and the inline
symbols in `index.html` use the same geometry. The ioline suite uses the io mark
with a line through it (`img/suite.svg`, shared with the favicon). Headlines use
Saira Semi Condensed; body text uses Encode Sans Expanded, loaded from Google Fonts with
local fallback fonts. All plugins are in beta and still
in the testing phase; this status appears above the selector, beside plugin
downloads, in the suite download heading, and in the FAQ.

## Bundle installers

See [scripts/README.md](scripts/README.md) to build a combined ZIP of all six
Windows VST3 plugins, a single Windows suite installer, and a macOS `.pkg` from
locally compiled macOS builds. `build-bundle.ps1 -ZipOnly` needs only PowerShell;
the default build also creates the installer using Inno Setup 6.3+.

The suite section and hero use `img/suite.svg`. The two suite download
buttons use stable assets on this repository's latest GitHub release. Nothing is
built on a push: start the **Build ioline suite** workflow by hand
(**Actions → Build ioline suite → Run workflow**) to build both packages and
republish the rolling `latest` release that makes those buttons live.
