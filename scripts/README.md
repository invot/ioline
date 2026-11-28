# ioline bundle

Includes **voxline, humline, sightline, breathline, timeline, glitchline,
pitchline and verline** as VST3 plugins. All plugins are **beta and still in the testing phase**. Standalone
applications are not bundled. glitchline has a Windows build only, so the macOS
package leaves it out.

## Windows

Install [Inno Setup 6.3 or newer](https://jrsoftware.org/isdl.php). From the
repository root, run in PowerShell:

```powershell
.\scripts\build-bundle.ps1 -Version 0.1.0-beta
```

This downloads the eight Windows VST3 ZIPs listed in `plugins.json`, extracts and
validates their Windows modules, and builds both the combined ZIP and installer:

```text
artifacts/ioline-bundle-0.1.0-beta-Windows.exe
artifacts/ioline-bundle-0.1.0-beta-Windows.exe.sha256
artifacts/ioline-bundle-0.1.0-beta-Windows.manifest.json
artifacts/ioline-suite-VST3-Windows.zip
artifacts/ioline-suite-VST3-Windows.zip.sha256
artifacts/ioline-suite-Setup-Windows.exe
artifacts/ioline-suite-Setup-Windows.exe.sha256
```

The suite installer is an identical copy with a stable download filename. The
combined ZIP contains all eight plugins in an `ioline` folder, installation
instructions, the beta notice, and a manifest with source URLs and file hashes.
Copy its `ioline` folder to `C:\Program Files\Common Files\VST3`, keeping each
`.vst3` directory intact. Both downloads contain VST3 plugins only.

To build just the combined ZIP, **no Inno Setup installation is needed**:

```powershell
.\scripts\build-bundle.ps1 -Version 0.1.0-beta -ZipOnly
```

### Publishing website downloads

The **Build ioline suite** workflow never runs on a push. Start it by hand from
**Actions → Build ioline suite → Run workflow**, enter a suite version, and leave
**Publish the downloads** checked for a real release (uncheck it for a review-only
build). A publishing run replaces the website's downloads in the release itself,
using the rolling release tag `latest`, which is moved to the newest commit each
run so no version tags pile up. It uploads no workflow artifacts, which keeps a
full artifact quota from breaking the release; a review-only run saves the
packages as workflow artifacts instead, kept for seven days. The website's two
stable asset links therefore always resolve:

- `https://github.com/invot/ioline/releases/latest/download/ioline-suite-Setup-Windows.exe`
- `https://github.com/invot/ioline/releases/latest/download/ioline-suite-VST3-Windows.zip`

The site buttons require a published release with those exact filenames. A beta
notice is included in the release title, installer and ZIP; the workflow marks
the release latest so `/releases/latest/download/` resolves. The version defaults
to `0.1.0-beta`, and the same tag is reused, so running it again simply replaces
the downloads.
Each run downloads the plugins' rolling builds again, so the published installer
follows the newest plugin commits. To release fixed inputs instead, build from
local versioned files with `-SourceDirectory` and upload those tested artifacts
by hand.

The installer requires admin access and installs into
`C:\Program Files\Common Files\VST3\ioline`. It includes an uninstaller in
`C:\Program Files\ioline bundle`. It does not remove individually installed
copies of the plugins; remove those copies first to avoid duplicates in the DAW.
Close audio applications before installing or uninstalling, then rescan plugins.

To use existing local builds instead of downloading:

```powershell
.\scripts\build-bundle.ps1 -SourceDirectory C:\Builds\Windows -Version 0.1.0-beta
```

The source folder must contain exactly one `<plugin>.vst3` for each plugin (case
insensitive), directly or in subfolders. Both single-file VST3 modules and modern
`.vst3` directories with `Contents\x86_64-win` are supported. To validate and stage
without Inno Setup:

```powershell
.\scripts\build-bundle.ps1 -SourceDirectory C:\Builds\Windows -PrepareOnly
```

An explicit compiler location is supported via `-CompilerPath`. Each invocation
uses an isolated `.bundle-build` directory, retained for inspection. Builds
record source URLs and SHA-256 hashes. Rolling `latest` URLs can change; use local,
versioned artifacts or pin URLs in `plugins.json` for reproducible releases.
Hashes record the inputs; they do not authenticate the publisher. Test install,
updates, DAW scanning and uninstall in a Windows VM before publishing. The script
does not sign the Windows installer.

## macOS

VST3 is a plugin format, not a platform-independent executable. **Windows VST3
files cannot become Mac plugins by repackaging them.** Compile each plugin for
macOS first, ideally as a universal binary with Apple Silicon (`arm64`) and Intel
(`x86_64`) support. Single-architecture builds work only in compatible hosts.

Anything marked `"macos": false` in `plugins.json` is skipped: glitchline is
Windows-only, so the package holds the other seven.

### Building the plugins for macOS

voxline, timeline and verline carry a `build-macos.sh` script; the steps below come
from their READMEs. Both need macOS 11 or newer, the Xcode command-line tools
(`xcode-select --install`) and CMake 3.22 or later.

voxline builds universal (Apple Silicon and Intel) VST3 and standalone bundles:

```bash
git clone https://github.com/invot/voxline
cd voxline
git clone --depth 1 --branch 8.0.6 https://github.com/juce-framework/JUCE.git .tools/JUCE-8.0.6
bash build-macos.sh          # VST3 and standalone
bash build-macos.sh tests    # headless DSP checks
```

timeline builds for the local architecture:

```bash
git clone https://github.com/invot/timeline
cd timeline
git clone --depth 1 --branch 8.0.6 https://github.com/juce-framework/JUCE.git .tools/JUCE-8.0.6
bash build-macos.sh
```

Outputs land under `build-macos/Voxline_artefacts/Release/` and
`build/macos/Timeline_artefacts/Release/`. Copy the complete `.vst3` bundles into
`~/Library/Audio/Plug-Ins/VST3/`, then pass their containing folder to the
packaging script below. The full instructions are in
[timeline's macOS section](https://github.com/invot/timeline#macos) and
[voxline's macOS section](https://github.com/invot/voxline#macos).

Once the macOS `.vst3` bundles exist, use Python 3 and Apple's `pkgbuild` and
`productbuild` tools on a Mac:

```bash
python3 scripts/build-macos-bundle.py /path/to/mac-builds --version 0.1.0
```

Output: `artifacts/ioline-bundle-0.1.0-beta-macOS.pkg`, a SHA-256 file, and a
manifest. Plugins install into `/Library/Audio/Plug-Ins/VST3/ioline`; a beta notice
is displayed in the installer and saved in `/Library/Application Support/ioline bundle`.
The package needs administrator permission. It does not include an uninstaller;
remove its seven `.vst3` bundles from that folder to uninstall. Remove separately
installed copies first to avoid duplicates.

Use `--prepare-only` to validate and stage without Apple's packaging tools. It
checks bundle metadata and Mach-O headers, not functionality or architecture
compatibility.

For public distribution, sign each plugin with a **Developer ID Application**
certificate before packaging. Then sign the installer with a **Developer ID
Installer** certificate:

```bash
python3 scripts/build-macos-bundle.py /path/to/signed-mac-builds --version 0.1.0 \
  --installer-identity "Developer ID Installer: Your Name (TEAMID)"
```

That option verifies staged plugin signatures before packaging. Installer signing
does not sign the plugins inside. After signing, notarize and staple with a
previously configured Keychain profile:

```bash
xcrun notarytool submit artifacts/ioline-bundle-0.1.0-beta-macOS.pkg \
  --keychain-profile ioline-notary --wait
xcrun stapler staple artifacts/ioline-bundle-0.1.0-beta-macOS.pkg
shasum -a 256 artifacts/ioline-bundle-0.1.0-beta-macOS.pkg > artifacts/ioline-bundle-0.1.0-beta-macOS.pkg.sha256
```

Regenerate the checksum after stapling because stapling changes the package.
Test the package and all plugins on a Mac before publishing. The website links to
the per-plugin macOS build steps. Add a bundle download link after an actual
installer has been built, tested and uploaded to a release.
