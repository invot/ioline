# ioline

Hi! This repository is **not the source code of the ioline plugin suite** — it is the website
about it. The bundled ioline suite release, though, is hosted right here on this repository's
[latest release](https://github.com/invot/ioline/releases/latest).

![Screenshot of the ioline website](img/site-screenshot.png)

The site covers six plugins, and each one lives in its own repository:

- [voxline](https://github.com/invot/voxline)
- [humline](https://github.com/invot/humline)
- [sightline](https://github.com/invot/sightline)
- [breathline](https://github.com/invot/breathline)
- [timeline](https://github.com/invot/timeline)
- [glitchline](https://github.com/invot/glitchline)

Plain HTML, CSS and JS, with no build step. Cloudflare Pages serves the repository root as is:

- **Build command:** none
- **Build output directory:** `/`

## Bundle installers

See [scripts/README.md](scripts/README.md) to build a combined ZIP of all six
Windows VST3 plugins, a single Windows suite installer, and a macOS `.pkg` from
locally compiled macOS builds. `build-bundle.ps1 -ZipOnly` needs only PowerShell;
the default build also creates the installer using Inno Setup 6.3+.

The two suite download buttons use stable assets on this repository's latest GitHub release.
Nothing is built on a push: start the **Build ioline suite** workflow by hand
(**Actions → Build ioline suite → Run workflow**) to build both packages and
republish the rolling `latest` release that makes those buttons live.
