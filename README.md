# ioline

The marketing site for the ioline plugin suite: voxline, humline and sightline, with breathline and
glitchline on the way.

Plain HTML, CSS and JS, with no build step. Cloudflare Pages serves the repository root as is:

- **Build command:** none
- **Build output directory:** `/`

## Turning on donations

Donations go through Stripe Payment Links. Cards, Apple Pay and Google Pay work from any country, with
no account needed to donate. Stripe charges 2.9% + 30¢ per payment, and nobody else takes a cut.

1. In the Stripe Dashboard, go to **Payment Links > New** and choose **Customers choose what to pay**.
   - Link 1: "Support an ioline plugin", preset amount **$2**, minimum $1.
   - Link 2: "Support the ioline suite", preset amount **$15**, minimum $1.
2. Paste both URLs at the top of [`js/site.js`](js/site.js):

   ```js
   const DONATE = {
     plugin: "https://donate.stripe.com/...",  // suggested $2
     suite:  "https://donate.stripe.com/...",  // suggested $15
   };
   ```

3. Push. The "Chip in" buttons and the note after each download appear once a link is set. Until then
   they stay hidden, and the site still shows the suggested amounts.

Each plugin's button adds `?client_reference_id=<plugin>` to the link, so every payment in the Stripe
Dashboard shows which plugin it was for.

## Adding a plugin

1. Add a tile to the `.chain` in `index.html` (copy one; set `data-plugin`, `aria-controls` and the colour).
2. Add its `<article class="stage">` panel, with screenshots in `img/` as `.webp`.
3. Add a row to the downloads list in the suite section.
4. Add its logo as a `<symbol id="mark-…">` in the sprite at the top of `index.html`.

Download links point at each repository's rolling `latest` GitHub release, so they keep working as new
builds ship.

## Look

Colours come from the plugins' `Source/ui/Theme.h`. The type is Verdana, JUCE's default UI face on
Windows, which the plugins draw with. The logos are redrawn from each plugin's own paint code.
