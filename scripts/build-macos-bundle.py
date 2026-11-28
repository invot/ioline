#!/usr/bin/env python3
"""Bundle every ioline macOS plugin into one installer and one ZIP.

Without a source directory the script downloads the macOS archives recorded in
plugins.json, exactly as build-bundle.ps1 does for Windows. Each archive holds
an Audio Unit (.component), a VST3 (.vst3) and a standalone (.app); the
standalone app is left out, so the package installs AU and VST3 only.

--prepare-only stages and validates on any platform. --zip-only builds the
combined ZIP without Apple's tools. The .pkg needs macOS with the Xcode
Command Line Tools (pkgbuild and productbuild).
"""

import argparse
import hashlib
import json
import plistlib
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
MACH_O_MAGIC = {
    b"\xfe\xed\xfa\xce", b"\xce\xfa\xed\xfe",
    b"\xfe\xed\xfa\xcf", b"\xcf\xfa\xed\xfe",
    b"\xca\xfe\xba\xbe", b"\xbe\xba\xfe\xca",
    b"\xca\xfe\xba\xbf", b"\xbf\xba\xfe\xca",
}
BUNDLE_SUFFIXES = (".vst3", ".component", ".app")
VERSION_PATTERN = re.compile(r"^(\d+\.\d+\.\d+)(?:-([0-9A-Za-z][0-9A-Za-z.-]*))?$")
PKG_IDENTIFIER = "com.ioline.bundle.vst3"
STABLE_PKG = "ioline-suite-Setup-macOS.pkg"
ZIP_NAME = "ioline-suite-AU-VST3-macOS.zip"


def find_bundle(source, name, kind):
    """Return the one <name>.<kind> bundle in source, validating its Mach-O payload."""
    wanted = f"{name}.{kind}"
    matches = [p for p in source.rglob("*")
               if p.name.lower() == wanted
               and not any(parent.name.lower().endswith(BUNDLE_SUFFIXES)
                           for parent in p.relative_to(source).parents if parent != Path("."))]
    if len(matches) != 1:
        raise ValueError(f"Expected exactly one {wanted} in {source}; found {len(matches)}")
    bundle = matches[0]
    info_path = bundle / "Contents" / "Info.plist"
    if not bundle.is_dir() or not info_path.is_file():
        raise ValueError(f"{bundle} is not a macOS plugin bundle. Windows plugin files cannot be repackaged for macOS.")
    with info_path.open("rb") as stream:
        info = plistlib.load(stream)
    executable = info.get("CFBundleExecutable", "")
    if not executable or Path(executable).name != executable:
        raise ValueError(f"Invalid CFBundleExecutable in {info_path}")
    binary = bundle / "Contents" / "MacOS" / executable
    if not binary.is_file():
        raise ValueError(f"Missing macOS executable: {binary}")
    with binary.open("rb") as stream:
        if stream.read(4) not in MACH_O_MAGIC:
            raise ValueError(f"{binary} is not a Mach-O executable; supply a compiled macOS build.")
    return bundle


def run(*args):
    subprocess.run([str(arg) for arg in args], check=True)


def download(url, destination):
    request = urllib.request.Request(url, headers={"User-Agent": "ioline-bundle"})
    with urllib.request.urlopen(request, timeout=120) as response, destination.open("wb") as stream:
        shutil.copyfileobj(response, stream)


def extract_archive(archive, destination):
    if sys.platform == "darwin":
        # Keep permissions, symlinks, extended attributes and signatures intact.
        run("/usr/bin/ditto", "-x", "-k", archive, destination)
    else:
        with zipfile.ZipFile(archive) as bundle_zip:
            bundle_zip.extractall(destination)


def copy_bundle(source, destination):
    if sys.platform == "darwin":
        # Preserve signatures, extended attributes and resource forks.
        run("/usr/bin/ditto", source, destination)
    else:
        shutil.copytree(source, destination, symlinks=True)


def build_zip(directory, archive):
    # ZipInfo.from_file keeps the executable bit, which the bundles need.
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as bundle_zip:
        for path in sorted(directory.rglob("*")):
            if not path.is_file():
                continue
            info = zipfile.ZipInfo.from_file(path, path.relative_to(directory).as_posix())
            info.compress_type = zipfile.ZIP_DEFLATED
            if "/Contents/MacOS/" in f"/{info.filename}":
                # Windows builds cannot record the executable bit, but macOS needs it.
                info.external_attr = (0o100755 << 16) | (info.external_attr & 0xFFFF)
            with path.open("rb") as stream, bundle_zip.open(info, "w") as member:
                shutil.copyfileobj(stream, member)


def write_checksum(path):
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    path.with_name(path.name + ".sha256").write_text(f"{digest}  {path.name}\n", encoding="ascii")


def main():
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", nargs="?", type=Path,
                        help="Directory containing the macOS .vst3/.component bundles; omit to download them")
    parser.add_argument("--version", default="0.1.0-beta",
                        help="Suite version, for example 0.1.0-beta (default: 0.1.0-beta)")
    parser.add_argument("--output", type=Path, default=HERE.parent / "artifacts")
    parser.add_argument("--installer-identity", help="Developer ID Installer certificate name")
    parser.add_argument("--prepare-only", action="store_true",
                        help="Validate and stage without packaging")
    parser.add_argument("--zip-only", action="store_true",
                        help="Build the combined ZIP without Apple's packaging tools")
    args = parser.parse_args()

    match = VERSION_PATTERN.fullmatch(args.version)
    if not match:
        parser.error("--version must have the form 0.1.0 or 0.1.0-beta")
    numeric, suffix = match.group(1), match.group(2) or "beta"
    label = f"{numeric}-{suffix}"
    packaging = not args.prepare_only and not args.zip_only
    if packaging and sys.platform != "darwin":
        parser.error("Build the .pkg on macOS. --zip-only and --prepare-only work on other platforms.")
    if packaging:
        for tool in ("pkgbuild", "productbuild"):
            if not shutil.which(tool):
                parser.error(f"Missing Apple tool: {tool}. Install the Xcode Command Line Tools.")
    source = None
    if args.source:
        source = args.source.resolve()
        if not source.is_dir():
            parser.error(f"Source directory does not exist: {source}")

    plugins = json.loads((HERE / "plugins.json").read_text(encoding="utf-8"))
    # Entries marked "macos": false have no macOS build and are left out of the package.
    skipped = [plugin["id"] for plugin in plugins if not plugin.get("macos", True)]
    mac_plugins = [plugin for plugin in plugins if plugin.get("macos", True)]
    if source is None:
        missing = [plugin["id"] for plugin in mac_plugins if not plugin.get("macosArchive")]
        if missing:
            parser.error("plugins.json has no macosArchive for " + ", ".join(missing) + "; pass a source directory.")

    build_root = HERE.parent / ".bundle-build"
    build_root.mkdir(exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix="macos-", dir=build_root))
    root = work / "root"
    vst3_dir = root / "Library/Audio/Plug-Ins/VST3/ioline"
    au_dir = root / "Library/Audio/Plug-Ins/Components"
    vst3_dir.mkdir(parents=True)
    au_dir.mkdir(parents=True)
    records = []

    for plugin in mac_plugins:
        name = plugin["id"]
        archive_hash = None
        origin = source
        if source is None:
            archive = work / f"{name}.zip"
            extract = work / "downloads" / name
            extract.mkdir(parents=True)
            print(f"Downloading {name}...", flush=True)
            download(plugin["macosArchive"], archive)
            archive_hash = hashlib.sha256(archive.read_bytes()).hexdigest()
            extract_archive(archive, extract)
            origin = extract
        vst3 = find_bundle(origin, name, "vst3")
        au = find_bundle(origin, name, "component")
        copy_bundle(vst3, vst3_dir / vst3.name)
        copy_bundle(au, au_dir / au.name)
        records.append({
            "plugin": name,
            "source": plugin["macosArchive"] if source is None else str(vst3.parent),
            "archiveSha256": archive_hash,
            "vst3": vst3.name,
            "au": au.name,
        })

    names = [record["plugin"] for record in records]
    skipped_note = (f"{', '.join(skipped).capitalize()} has no macOS build and is not included.\n"
                    if skipped else "")
    notice = root / "Library/Application Support/ioline bundle/README.txt"
    notice.parent.mkdir(parents=True)
    notice.write_text(
        "ioline suite — BETA / IN TESTING\n\n"
        "All plugins are in beta and still in the testing phase.\n"
        f"Includes {', '.join(names)} as Audio Unit and VST3 plugins.\n"
        f"{skipped_note}\n"
        "Standalone applications are not included.\n\n"
        "Installed:\n"
        "  /Library/Audio/Plug-Ins/VST3/ioline/<plugin>.vst3\n"
        "  /Library/Audio/Plug-Ins/Components/<plugin>.component\n\n"
        "Close your DAW before installing, then rescan plugins. Separately installed\n"
        "copies are not removed; remove those first to avoid duplicates.\n\n"
        "To uninstall, delete the ioline folder listed above and the eight\n"
        ".component bundles in /Library/Audio/Plug-Ins/Components.\n\n"
        "Source code and issue reporting:\n" +
        "".join(f"https://github.com/invot/{name}\n" for name in names), encoding="utf-8")

    manifest = {
        "version": label, "status": "beta",
        "plugins": records,
        "files": [{"path": p.relative_to(root).as_posix(),
                   "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
                  for p in sorted(root.rglob("*")) if p.is_file()],
    }
    manifest_path = work / "bundle-manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    if args.prepare_only:
        print(f"Prepared {len(records)} macOS plugins: {root}")
        print(f"Provenance and SHA-256 hashes: {manifest_path}")
        return

    if args.installer_identity and packaging:
        # Installer signing does not sign the plugins inside it.
        for record in records:
            for bundle in (vst3_dir / record["vst3"], au_dir / record["au"]):
                run("/usr/bin/codesign", "--verify", "--deep", "--strict", bundle)

    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    shutil.copy2(manifest_path, output / f"ioline-bundle-{label}-macOS.manifest.json")

    # The combined ZIP installs by hand, for anyone who would rather not run an
    # installer. Standalone apps are excluded, and AU bundles stay out of the
    # nested ioline folder because Audio Unit hosts only scan their top level.
    package = work / "package"
    shutil.copytree(vst3_dir, package / "ioline/VST3")
    shutil.copytree(au_dir, package / "ioline/Components")
    shutil.copy2(HERE / "suite-install-macos.txt", package / "INSTALL.txt")
    shutil.copy2(manifest_path, package / "bundle-manifest.json")
    archive_path = output / ZIP_NAME
    build_zip(package, archive_path)
    write_checksum(archive_path)
    print(f"Built: {archive_path}")
    if args.zip_only:
        return

    component = work / "ioline-vst3.pkg"
    components = work / "components.plist"
    run("pkgbuild", "--analyze", "--root", root, components)
    with components.open("rb") as stream:
        component_info = plistlib.load(stream)
    for item in component_info:
        item["BundleIsRelocatable"] = False
    with components.open("wb") as stream:
        plistlib.dump(component_info, stream)
    run("pkgbuild", "--root", root, "--component-plist", components,
        "--identifier", PKG_IDENTIFIER, "--version", numeric,
        "--install-location", "/", component)
    resources = work / "resources"
    resources.mkdir()
    skipped_html = f" {', '.join(skipped)} has no macOS build and is not included." if skipped else ""
    (resources / "welcome.html").write_text(
        "<!doctype html><html lang='en'><meta charset='utf-8'><title>ioline suite</title>"
        "<body><h1>ioline suite</h1><h2>Beta / in testing</h2>"
        f"<p>All {len(names)} plugins are in beta and still in the testing phase.</p>"
        f"<p>Includes {', '.join(names)} as Audio Unit and VST3 plugins. "
        "Standalone applications are not included."
        f"{skipped_html}</p>"
        "<p>Close your DAW before installing, then rescan plugins.</p></body></html>", encoding="utf-8")
    distribution = work / "distribution.xml"
    distribution.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<installer-gui-script minSpecVersion="1"><title>ioline suite (beta)</title>'
        '<welcome file="welcome.html"/><options customize="never" require-scripts="false"/>'
        '<domains enable_localSystem="true" enable_currentUserHome="false" enable_anywhere="false"/>'
        '<choices-outline><line choice="default"/></choices-outline>'
        f'<choice id="default" visible="false"><pkg-ref id="{PKG_IDENTIFIER}"/></choice>'
        f'<pkg-ref id="{PKG_IDENTIFIER}" version="{numeric}" onConclusion="none">'
        'ioline-vst3.pkg</pkg-ref></installer-gui-script>\n', encoding="utf-8")
    installer = output / f"ioline-bundle-{label}-macOS.pkg"
    command = ["productbuild", "--distribution", distribution, "--package-path", work,
               "--resources", resources]
    if args.installer_identity:
        command.extend(["--sign", args.installer_identity])
    run(*command, installer)
    shutil.copy2(manifest_path, installer.with_suffix(".pkg.manifest.json"))
    write_checksum(installer)
    # A stable filename is what the website's suite button points at.
    stable = output / STABLE_PKG
    shutil.copy2(installer, stable)
    write_checksum(stable)
    print(f"Built: {installer}")
    print("Test the installer on macOS before publishing. Public distribution also needs notarization.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError, plistlib.InvalidFileException,
            zipfile.BadZipFile) as exc:
        print(f"Bundle build failed: {exc}", file=sys.stderr)
        sys.exit(1)
