# ioline bundle

Includes **voxline, humline, sightline, breathline, timeline, glitchline,
pitchline and verline**. All plugins are **beta and still in the testing phase**.
Windows packages contain VST3 plugins; macOS packages contain Audio Unit and VST3
plugins. Standalone applications are not bundled.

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
run so no version tags pile up. The Windows job creates that release and uploads
its packages; a macOS job then builds the macOS packages on `macos-latest` and
adds them to it. Publishing runs upload no workflow artifacts, which keeps a full
artifact quota from breaking the release; a review-only run saves the packages as
workflow artifacts instead, kept for seven days. The website's four stable asset
links therefore always resolve:

- `https://github.com/invot/ioline/releases/latest/download/ioline-suite-Setup-Windows.exe`
- `https://github.com/invot/ioline/releases/latest/download/ioline-suite-VST3-Windows.zip`
- `https://github.com/invot/ioline/releases/latest/download/ioline-suite-Setup-macOS.pkg`
- `https://github.com/invot/ioline/releases/latest/download/ioline-suite-AU-VST3-macOS.zip`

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

Downloads two packages for all eight plugins: an installer and a combined ZIP.
Each plugin goes in as an Audio Unit (`.component`) and a VST3 (`.vst3`); the
standalone `.app` in the plugins' archives is left out, as on Windows.

The default build downloads the `macosArchive` URL of every entry in `plugins.json`,
extracts it, and checks each bundle's `Contents/Info.plist` and Mach-O executable.
It needs macOS 11 or newer with the Xcode command-line tools
(`xcode-select --install`) for `pkgbuild` and `productbuild`:

```bash
python3 scripts/build-macos-bundle.py --version 0.1.0-beta
```

`--version` also accepts `0.1.0`: Apple's package identifiers need the numeric part,
so the suffix is used in the filenames only and defaults to `beta`. Output in
`artifacts/`:

```text
ioline-bundle-0.1.0-beta-macOS.pkg
ioline-bundle-0.1.0-beta-macOS.pkg.sha256
ioline-bundle-0.1.0-beta-macOS.pkg.manifest.json
ioline-suite-Setup-macOS.pkg                identical copy, stable download name
ioline-suite-Setup-macOS.pkg.sha256
ioline-suite-AU-VST3-macOS.zip              combined ZIP for manual installation
ioline-suite-AU-VST3-macOS.zip.sha256
```

The installer needs administrator permission. It copies the VST3 bundles to
`/Library/Audio/Plug-Ins/VST3/ioline` and the AU components to
`/Library/Audio/Plug-Ins/Components`; the components are not nested because Audio
Unit hosts only scan the top level of that folder. A beta notice is shown in the
installer and saved in `/Library/Application Support/ioline bundle/README.txt`.

The ZIP installs without an installer: `ioline/VST3/*.vst3` goes in
`~/Library/Audio/Plug-Ins/VST3` and `ioline/Components/*.component` in
`~/Library/Audio/Plug-Ins/Components`, with `INSTALL.txt` and
`bundle-manifest.json` alongside. Use `/Library/Audio/Plug-Ins/` instead to install
for every user. To uninstall either package, delete those bundles.

Use `--zip-only` to build just the combined ZIP without Apple's tools; it works on
any platform. `--prepare-only` validates and stages without packaging. To package
your own builds instead of the published archives:

```bash
python3 scripts/build-macos-bundle.py /path/to/mac-builds --version 0.1.0-beta
```

The folder must hold exactly one `<plugin>.vst3` and one `<plugin>.component` per
plugin, directly or in subfolders. Builds are staged into an isolated
`.bundle-build/macos-*` directory with a manifest recording sources and SHA-256
hashes; rolling `latest` URLs can change, so use local versioned builds for a
reproducible package.

For public distribution, sign each plugin with a **Developer ID Application**
certificate before packaging. Then sign the installer with a **Developer ID
Installer** certificate:

```bash
python3 scripts/build-macos-bundle.py /path/to/signed-mac-builds --version 0.1.0-beta \
  --installer-identity "Developer ID Installer: Your Name (TEAMID)"
```

That option verifies staged plugin signatures before packaging. Installer signing
does not sign the plugins inside. After signing, notarize and staple with a
previously configured Keychain profile, then regenerate the checksums and the
stable-name copy:

```bash
xcrun notarytool submit artifacts/ioline-bundle-0.1.0-beta-macOS.pkg \
  --keychain-profile ioline-notary --wait
xcrun stapler staple artifacts/ioline-bundle-0.1.0-beta-macOS.pkg
shasum -a 256 artifacts/ioline-bundle-0.1.0-beta-macOS.pkg > artifacts/ioline-bundle-0.1.0-beta-macOS.pkg.sha256
cp artifacts/ioline-bundle-0.1.0-beta-macOS.pkg artifacts/ioline-suite-Setup-macOS.pkg
shasum -a 256 artifacts/ioline-suite-Setup-macOS.pkg > artifacts/ioline-suite-Setup-macOS.pkg.sha256
```

Regenerate the checksum after stapling because stapling changes the package. Test
both packages and all eight plugins on a Mac before publishing.
