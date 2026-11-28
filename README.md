# ioline

Hi! This repository is **not the source code of the ioline plugin suite** — it is the website
about it. The bundled ioline suite release, though, is hosted right here on this repository's
[latest release](https://github.com/invot/ioline/releases/latest).

![Screenshot of the ioline website](img/site-screenshot.png)

The site covers eight plugins, and each one lives in its own repository:

| | Plugin | What it does |
|:--:|---|---|
| <img src="img/icons/voxline.svg" width="30" height="30" alt=""> | [voxline](https://github.com/invot/voxline) | A whole vocal chain on one page: pitch correction, EQ, de-essing, two compressors, drive, chorus, delay, reverb, stereo width and a limiter. |
| <img src="img/icons/humline.svg" width="30" height="30" alt=""> | [humline](https://github.com/invot/humline) | Turns singing and beatboxing into MIDI: voice to notes in your key, beatbox to drums, played through whatever synth sits after it. |
| <img src="img/icons/sightline.svg" width="30" height="30" alt=""> | [sightline](https://github.com/invot/sightline) | Plays MIDI with hand gestures: move a hand onto a target beside your webcam picture and the instrument on your track plays that note. |
| <img src="img/icons/breathline.svg" width="30" height="30" alt=""> | [breathline](https://github.com/invot/breathline) | Inhale control plus a de-esser: finds breaths and rides them down, and softens harsh S sounds with two independently switchable stages. |
| <img src="img/icons/timeline.svg" width="30" height="30" alt=""> | [timeline](https://github.com/invot/timeline) | Warps audio timing along a curve you draw: slow it down, hold a moment in place, reverse it or tape-stop it, all locked to your host's tempo. |
| <img src="img/icons/glitchline.svg" width="30" height="30" alt=""> | [glitchline](https://github.com/invot/glitchline) | Breaks a sound on purpose with four circuits: drive, bitcrush, wavefold and digital corruption, with a live output trace. |
| <img src="img/icons/pitchline.svg" width="30" height="30" alt=""> | [pitchline](https://github.com/invot/pitchline) | Edits pitch in recorded audio: draw a pitch curve cycle by cycle, or detect and tune an imported vocal note by note, or transpose a whole clip. |
| <img src="img/icons/verline.svg" width="30" height="30" alt=""> | [verline](https://github.com/invot/verline) | A reverse echo: captures a short piece of audio, turns it around and plays it back backwards, with feedback repeats and a live reversed-output trace. |


## Bundle installers

See [scripts/README.md](scripts/README.md) to build one combined ZIP and one suite
installer per platform: all eight Windows VST3 plugins, and all eight macOS AU +
VST3 plugins. Both scripts download the plugins' published archives by default.
`build-bundle.ps1 -ZipOnly` needs only PowerShell; the macOS `.pkg` needs a Mac
with Apple's packaging tools.

The four suite download buttons use stable assets on this repository's latest GitHub release.
Nothing is built on a push: start the **Build ioline suite** workflow by hand
(**Actions → Build ioline suite → Run workflow**) to build the Windows and macOS
packages and republish the rolling `latest` release that makes those buttons live.

## Building a bundled installer yourself

The suite installer in this repository's [latest release](https://github.com/invot/ioline/releases/latest)
is built with the scripts in `scripts/`, and you can reproduce it yourself. You do
not need any of this to use the plugins — these instructions are for making your
own combined package of the whole suite on Windows, Linux or macOS.

| Target | Tooling in this repository | Result |
|---|---|---|
| Windows | `scripts/build-bundle.ps1` plus Inno Setup 6.3+ | `.exe` installer, combined ZIP |
| macOS | `scripts/build-macos-bundle.py` plus Apple `pkgbuild`/`productbuild` | `.pkg` installer, combined ZIP |
| Linux | none shipped; compile the plugins and package them by hand | `.tar.gz`, or a `.deb` built with `dpkg-deb` |

### Before you start (all platforms)

1. Clone this repository and work from its root:

   ```bash
   git clone https://github.com/invot/ioline
   cd ioline
   ```

2. Pick a version string. Windows and macOS take the same form, for example
   `0.1.0-beta`; the macOS script needs the **numeric** part only for `--version`
   and adds the beta suffix itself.

3. Decide where the plugins come from. Windows and macOS packages reuse the
   published archives, so neither needs a compiler; Linux packages need the plugin
   sources compiled on that platform first, as their section describes.

4. Read the plugin list in `scripts/plugins.json`. It holds one entry per plugin:
   its `id` and the Windows and macOS archives it downloads. Remove an entry there
   to leave that plugin out of a package; both scripts follow the file.

Every plugin is **beta and still in testing**. Keep that wording in anything you
redistribute, and test the packages on a clean machine before you publish them.
Nothing in this repository signs a package for you.

### Windows: `.exe` installer and combined ZIP

Windows VST3 bundles are published for all eight plugins, so this is the shortest
path and the only one that needs no compiler.

1. Install [Inno Setup 6.3 or newer](https://jrsoftware.org/isdl.php) (the `ISCC.exe`
   compiler). Skip this step if you only want the ZIP, or only want to stage and
   validate files; see the flags below.

2. From the repository root in PowerShell, build from the published plugins:

   ```powershell
   .\scripts\build-bundle.ps1 -Version 0.1.0-beta
   ```

   The script downloads each `windowsArchive` URL from `plugins.json`, extracts it,
   finds exactly one `<plugin>.vst3` per plugin, and checks every module begins with
   an `MZ` header. Single-file VST3 DLLs and modern `.vst3` directories with
   `Contents\x86_64-win` are both accepted. Files are staged into a fresh
   `.bundle-build\<guid>` directory, which is kept for inspection, together with a
   `bundle-manifest.json` recording source URLs and SHA-256 hashes.

3. Collect the outputs from `artifacts\`:

   ```text
   ioline-bundle-0.1.0-beta-Windows.exe          the Inno Setup installer
   ioline-bundle-0.1.0-beta-Windows.exe.sha256
   ioline-bundle-0.1.0-beta-Windows.manifest.json
   ioline-suite-Setup-Windows.exe                same installer, stable name
   ioline-suite-Setup-Windows.exe.sha256
   ioline-suite-VST3-Windows.zip                 combined ZIP
   ioline-suite-VST3-Windows.zip.sha256
   ```

   The two stable filenames are what the website's download buttons point at.

**Use builds you compiled yourself.** Run each plugin's own Windows build
(`build.sh`, `build.ps1`, or its README steps), then point the script at a folder
containing the results:

```powershell
.\scripts\build-bundle.ps1 -SourceDirectory C:\Builds\Windows -Version 0.1.0-beta
```

That folder must hold exactly one `<plugin>.vst3` per plugin, directly or in
subfolders. Useful flags: `-ZipOnly` skips Inno Setup and builds only the ZIP,
`-PrepareOnly` validates and stages without compiling anything, `-OutputDirectory`
changes `artifacts\`, and `-CompilerPath` points at an `ISCC.exe` that is not on
`PATH`. `scripts/README.md` covers each one in more detail.

**Change what the installer does.** `scripts/ioline-bundle.iss` is the Inno Setup
script: `{commoncf64}\VST3\ioline` is the install folder, `PrivilegesRequired=admin`
and `ArchitecturesAllowed=x64compatible` control the requirements, and
`InfoBeforeFile` shows `scripts/bundle-notice.txt` before installation. Leave the
`#define`/`#error` block at the top alone — the build passes `BundleVersion`,
`StageDir` and `OutputDir` on the compiler command line. `scripts/suite-install.txt`
becomes `INSTALL.txt` in the ZIP; edit it if you change paths or plugin counts.

**Test and check** in a Windows 10/11 VM: install, scan in a DAW, uninstall from
Settings, and confirm `C:\Program Files\Common Files\VST3\ioline` is gone. Compare
`certutil -hashfile artifacts\ioline-suite-Setup-Windows.exe SHA256` with the
`.sha256` file. To sign the installer for public distribution, use your own
code-signing certificate with `signtool sign /fd SHA256 /tr <timestamp-url> /td SHA256
artifacts\ioline-suite-Setup-Windows.exe` — then regenerate the checksum, because
signing changes the file.

### Linux: `.tar.gz` or `.deb`

There is no Linux packaging script in this repository and **no Linux build is
published**, so you compile the plugins first. VST3 is a plugin format, not a
portable binary: Windows and macOS modules cannot be repackaged for Linux. The
plugins are JUCE 8 projects, so a Linux build normally works, but the sources are
developed on Windows and macOS and may need small fixes for platform-specific
code.

1. Install a compiler toolchain, CMake 3.22 or newer, and JUCE's Linux
dependencies (these are the Debian/Ubuntu package names):

   ```bash
   sudo apt update
   sudo apt install build-essential cmake pkg-config git \
     libasound2-dev libjack-jackd2-dev \
     libfreetype6-dev libfontconfig1-dev \
     libx11-dev libxext-dev libxinerama-dev libxrandr-dev libxcursor-dev \
     libxcomposite-dev libcurl4-openssl-dev libwebkit2gtk-4.1-dev
   ```

   On Fedora, Arch and others install the equivalents (`alsa-lib-devel`,
   `freetype-devel`, `libcurl-devel`, `webkit2gtk4.1-devel`, and so on).

2. Build each plugin you want to include. glitchline has no Linux build yet; the other
   seven build the same way — clone, put JUCE 8.0.6 in the ignored `.tools` folder
   the projects already look for, then configure and build:

   ```bash
   git clone https://github.com/invot/timeline
   cd timeline
   git clone --depth 1 --branch 8.0.6 https://github.com/juce-framework/JUCE.git .tools/JUCE-8.0.6
   cmake -S . -B build-linux -DCMAKE_BUILD_TYPE=Release
   cmake --build build-linux --parallel "$(nproc)"
   find build-linux -name '*.vst3' -maxdepth 5
   ```

   Repeat for `voxline`, `humline`, `sightline`, `breathline`, `pitchline` and `verline`. If configure
   cannot find JUCE, pass the variable that project documents (`-DVX_JUCE_DIR=…`
   for voxline, `TIMELINE_JUCE_DIR` for timeline, and likewise for the rest).
   A Linux VST3 bundle is a directory named `<plugin>.vst3` whose module lives at
   `Contents/x86_64-linux/<plugin>.so` (or `aarch64-linux` on ARM). Keep the whole
   directory; the `.so` on its own is not installable.

3. Collect the bundles into a staging folder:

   ```bash
   mkdir -p staging/ioline
   for p in voxline humline sightline breathline timeline pitchline verline; do
     cp -a /path/to/$p.vst3 staging/ioline/
   done

   # every bundle must contain its module
   for b in staging/ioline/*.vst3; do
     n=$(basename "$b" .vst3)
     find "$b/Contents" -name "$n.so" -print -quit | grep -q . \
       || echo "missing module: $b"
   done
   ```

   Add the beta notice and install notes next to them. `scripts/suite-install.txt`
   is written for Windows, so edit a copy for Linux paths rather than shipping it
   unchanged.

4. Package a tarball — the simplest option, no root needed to build:

   ```bash
   mkdir -p artifacts
   tar -czf artifacts/ioline-suite-VST3-Linux.tar.gz -C staging ioline
   sha256sum artifacts/ioline-suite-VST3-Linux.tar.gz \
     > artifacts/ioline-suite-VST3-Linux.tar.gz.sha256
   ```

   Users unpack it and copy `ioline` into `~/.vst3/` (or `/usr/local/lib/vst3/`
   for all users), keeping each `.vst3` directory intact, then rescan in their DAW.

5. Or package a `.deb` so the files land in the system VST3 folder. Build it on
   the same architecture you compiled for (`amd64` for `x86_64-linux`, `arm64` for
   `aarch64-linux`) and make one package per architecture:

   ```bash
   mkdir -p deb/DEBIAN deb/usr/lib/vst3/ioline
   cp -a staging/ioline/. deb/usr/lib/vst3/ioline/

   # control fields must start in column 1: no space before them and a single
   # space before each Description continuation line
   printf '%s\n' \
     'Package: ioline-suite' \
     'Version: 0.1.0~beta' \
     'Architecture: amd64' \
     'Maintainer: Your Name <you@example.com>' \
     'Section: sound' \
     'Priority: optional' \
     'Depends: libc6, libstdc++6, libasound2, libfreetype6, libx11-6, libxext6, libxinerama1, libxrandr2, libxcursor1, libcurl4' \
     'Description: ioline suite - beta VST3 plugins' \
     ' voxline, humline, sightline, breathline, timeline, pitchline and verline as VST3' \
     ' plugins.' \
     ' All plugins are beta and still in the testing phase.' \
     > deb/DEBIAN/control

   dpkg-deb --root-owner-group --build deb artifacts/ioline-suite_0.1.0~beta_amd64.deb
   ( cd artifacts && sha256sum ioline-suite_0.1.0~beta_amd64.deb \
       > ioline-suite_0.1.0~beta_amd64.deb.sha256 )
   ```

   Keep the `Depends` line in step with what your builds actually link against
   (`ldd` on each `Contents/*-linux/*.so` shows it). `~beta` sorts before `0.1.0`,
   so a later stable `0.1.0` upgrades cleanly. To remove the package, users run
   `sudo dpkg -r ioline-suite`; the plugins go with it.

6. Test in a clean environment — a container or a fresh VM — with `dpkg -i` or a
   manual copy into `~/.vst3`, then check that a DAW lists the plugins and loads
   audio. Uninstall and confirm nothing is left in the VST3 folder.

### macOS: `.pkg` installer and combined ZIP

You need a Mac with macOS 11 or newer and the Xcode command-line tools
(`xcode-select --install`); `pkgbuild` and `productbuild` are part of them. Nothing
has to be compiled: as on Windows, the script downloads each plugin's published
macOS archive. glitchline now ships a macOS build too, so the package holds all
eight plugins.

1. From the repository root, build from the published plugins:

   ```bash
   python3 scripts/build-macos-bundle.py --version 0.1.0-beta
   ```

   The script downloads each `macosArchive` URL from `plugins.json`, extracts it,
   and finds exactly one `<plugin>.vst3` and one `<plugin>.component` (the Audio
   Unit) per plugin. Each bundle is checked for a valid `Contents/Info.plist` and a
   Mach-O executable in `Contents/MacOS/`; the standalone `.app` in those archives
   is left out. Files are staged into a fresh `.bundle-build/macos-<random>`
   directory, kept for inspection, with a `bundle-manifest.json` recording source
   URLs and SHA-256 hashes.

2. Collect the outputs from `artifacts/`:

   ```text
   ioline-bundle-0.1.0-beta-macOS.pkg            the productbuild installer
   ioline-bundle-0.1.0-beta-macOS.pkg.sha256
   ioline-bundle-0.1.0-beta-macOS.pkg.manifest.json
   ioline-suite-Setup-macOS.pkg                  same installer, stable name
   ioline-suite-Setup-macOS.pkg.sha256
   ioline-suite-AU-VST3-macOS.zip                combined ZIP, manual install
   ioline-suite-AU-VST3-macOS.zip.sha256
   ```

   The two stable filenames are what the website's suite buttons point at.

3. The installer copies the VST3 bundles to
   `/Library/Audio/Plug-Ins/VST3/ioline` and the AU components to
   `/Library/Audio/Plug-Ins/Components`, which is not nested because Audio Unit
   hosts only scan the top level of that folder. A beta notice is shown in the
   installer and saved in `/Library/Application Support/ioline bundle/README.txt`,
   and installing needs an administrator password. The ZIP holds the same bundles
   under `ioline/VST3` and `ioline/Components` with `INSTALL.txt` for a per-user
   install into `~/Library/Audio/Plug-Ins`. To uninstall either one, delete those
   bundles. `--output` changes the destination.

**Use builds you compiled yourself.** Compile each plugin on the Mac as its
repository describes, then point the script at a folder containing the results:

```bash
python3 scripts/build-macos-bundle.py /path/to/mac-builds --version 0.1.0-beta
```

That folder must hold exactly one `<plugin>.vst3` and one `<plugin>.component` per
plugin, directly or in subfolders. `--zip-only` builds just the combined ZIP and
runs on any platform, without Apple's tools; `--prepare-only` only validates and
stages. `--version` takes `0.1.0` or `0.1.0-beta`; Apple's package identifiers need
`x.y.z`, so the numeric part is used there and the suffix defaults to `beta`.

4. For distribution outside your own machine, sign **before** packaging: sign each
   plugin with a Developer ID Application certificate, then hand the installer
   script your Developer ID Installer identity, which verifies the staged plugin
   signatures:

   ```bash
   python3 scripts/build-macos-bundle.py /path/to/signed-mac-builds --version 0.1.0-beta \
     --installer-identity "Developer ID Installer: Your Name (TEAMID)"
   ```

   Installer signing does not sign the plugins inside, which is why the plugins are
   signed first. Then notarize and staple, and regenerate the checksums and the
   stable-name copy afterwards because stapling rewrites the package:

   ```bash
   xcrun notarytool submit artifacts/ioline-bundle-0.1.0-beta-macOS.pkg \
     --keychain-profile ioline-notary --wait
   xcrun stapler staple artifacts/ioline-bundle-0.1.0-beta-macOS.pkg
   shasum -a 256 artifacts/ioline-bundle-0.1.0-beta-macOS.pkg \
     > artifacts/ioline-bundle-0.1.0-beta-macOS.pkg.sha256
   cp artifacts/ioline-bundle-0.1.0-beta-macOS.pkg artifacts/ioline-suite-Setup-macOS.pkg
   shasum -a 256 artifacts/ioline-suite-Setup-macOS.pkg \
     > artifacts/ioline-suite-Setup-macOS.pkg.sha256
   ```

   The keychain profile comes from `xcrun notarytool store-credentials`. Confirm the
   result with `pkgutil --check-signature` and `spctl -a -vv -t install` on the
   `.pkg`, then install it on a clean Mac, load the plugins in a DAW and remove
   them by deleting the eight bundles from `/Library/Audio/Plug-Ins/VST3/ioline`
   and the eight `.component` bundles from
   `/Library/Audio/Plug-Ins/Components`.

### Common checks before you publish anything

- The package contains VST3 plugins only; standalone applications are not part of
  the suite.
- Every `.vst3` directory is complete and keeps its `Contents` subfolders, and the
  archive is flat enough that extracting it does not leave a stray top folder.
- The `.sha256` file matches the file you are about to upload. Hashes record what
  was built; they do not authenticate you as the publisher.
- Someone who installed a plugin individually first must remove that copy, or the
  DAW will list the plugin twice.
- Leave a plugin out only when it has no build for that platform, and say so in
  your release notes. All eight ship on Windows and macOS; glitchline has no Linux
  build yet.
- `plugins.json` points at rolling `latest` URLs, so two Windows builds a week
  apart can contain different code. Pin URLs or use local versioned builds when you
  need a reproducible package.

You can also attach your own packages to a release by hand — keep the stable
filenames above if the website's download buttons should resolve to them.
