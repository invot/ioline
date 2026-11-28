#!/usr/bin/env python3
"""Package locally compiled macOS VST3 bundles using Apple's installer tools."""

import argparse
import hashlib
import json
import plistlib
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
MACH_O_MAGIC = {
    b"\xfe\xed\xfa\xce", b"\xce\xfa\xed\xfe",
    b"\xfe\xed\xfa\xcf", b"\xcf\xfa\xed\xfe",
    b"\xca\xfe\xba\xbe", b"\xbe\xba\xfe\xca",
    b"\xca\xfe\xba\xbf", b"\xbf\xba\xfe\xca",
}


def find_plugin(source, name):
    matches = [p for p in source.rglob("*") if p.name.lower() == name + ".vst3"
               and not any(parent.name.lower().endswith(".vst3")
                           for parent in p.relative_to(source).parents if parent != Path("."))]
    if len(matches) != 1:
        raise ValueError(f"Expected exactly one {name}.vst3 in {source}; found {len(matches)}")
    bundle = matches[0]
    info_path = bundle / "Contents" / "Info.plist"
    if not bundle.is_dir() or not info_path.is_file():
        raise ValueError(f"{bundle} is not a macOS VST3 bundle. Windows VST3 files cannot be repackaged for macOS.")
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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Directory containing the macOS .vst3 bundles to package")
    parser.add_argument("--version", default="0.1.0", help="Numeric installer version; releases are beta")
    parser.add_argument("--output", type=Path, default=HERE.parent / "artifacts")
    parser.add_argument("--installer-identity", help="Developer ID Installer certificate name")
    parser.add_argument("--prepare-only", action="store_true", help="Validate and stage without Apple's tools")
    args = parser.parse_args()
    if not re.fullmatch(r"\d+\.\d+\.\d+", args.version):
        parser.error("--version must have the form 0.1.0")
    source = args.source.resolve()
    if not source.is_dir():
        parser.error(f"Source directory does not exist: {source}")
    if not args.prepare_only and sys.platform != "darwin":
        parser.error("Build the .pkg on macOS. --prepare-only can validate macOS bundles on other platforms.")
    if not args.prepare_only:
        for tool in ("pkgbuild", "productbuild"):
            if not shutil.which(tool):
                parser.error(f"Missing Apple tool: {tool}. Install Xcode Command Line Tools.")

    plugins = json.loads((HERE / "plugins.json").read_text(encoding="utf-8"))
    # Entries marked "macos": false have no macOS build and are left out of the package.
    skipped = [plugin["id"] for plugin in plugins if not plugin.get("macos", True)]
    mac_plugins = [plugin for plugin in plugins if plugin.get("macos", True)]
    # Validate every input before creating a staging directory.
    bundles = [(plugin["id"], find_plugin(source, plugin["id"])) for plugin in mac_plugins]
    build_root = HERE.parent / ".bundle-build"
    build_root.mkdir(exist_ok=True)
    work = Path(tempfile.mkdtemp(prefix="macos-", dir=build_root))
    root = work / "root"
    destination = root / "Library/Audio/Plug-Ins/VST3/ioline"
    destination.mkdir(parents=True)
    for name, bundle in bundles:
        target = destination / bundle.name
        if sys.platform == "darwin":
            # Preserve signatures, extended attributes and resource forks.
            run("/usr/bin/ditto", bundle, target)
        else:
            shutil.copytree(bundle, target, symlinks=True)
        if args.installer_identity and not args.prepare_only:
            # Installer signing does not sign the plugins inside it.
            run("/usr/bin/codesign", "--verify", "--deep", "--strict", target)

    names = [name for name, _ in bundles]
    skipped_note = (f"{', '.join(skipped).capitalize()} has no macOS build and is not included.\n"
                    if skipped else "")
    notice = root / "Library/Application Support/ioline bundle/README.txt"
    notice.parent.mkdir(parents=True)
    notice.write_text(
        "ioline bundle — BETA / IN TESTING\n\n"
        "All plugins are in beta and still in the testing phase.\n"
        f"Includes {', '.join(names)} (VST3 only).\n"
        f"{skipped_note}\n"
        "Rescan plugins in your DAW after installation. Remove separately installed\n"
        "copies to avoid duplicates. Source code and issue reporting:\n" +
        "".join(f"https://github.com/invot/{name}\n" for name, _ in bundles), encoding="utf-8")
    manifest = {
        "version": args.version, "status": "beta",
        "plugins": [{"plugin": name, "source": str(bundle)} for name, bundle in bundles],
        "files": [{"path": str(p.relative_to(root)), "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
                  for p in sorted(root.rglob("*")) if p.is_file()],
    }
    manifest_path = work / "bundle-manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    if args.prepare_only:
        print(f"Prepared {len(bundles)} macOS plugins: {destination}")
        print(f"Provenance and SHA-256 hashes: {manifest_path}")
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
        "--identifier", "com.ioline.bundle.vst3", "--version", args.version,
        "--install-location", "/", component)
    resources = work / "resources"
    resources.mkdir()
    skipped_note = f" {', '.join(skipped)} has no macOS build and is not included." if skipped else ""
    (resources / "welcome.html").write_text(
        "<!doctype html><html lang='en'><meta charset='utf-8'><title>ioline bundle</title>"
        "<body><h1>ioline bundle</h1><h2>Beta / in testing</h2>"
        f"<p>All {len(names)} plugins are in beta and still in the testing phase.</p>"
        f"<p>Includes {', '.join(names)} as VST3 plugins. "
        "Standalone applications are not included."
        f"{skipped_note}</p>"
        "<p>Close your DAW before installing, then rescan plugins.</p></body></html>", encoding="utf-8")
    distribution = work / "distribution.xml"
    distribution.write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<installer-gui-script minSpecVersion="1"><title>ioline bundle (beta)</title>'
        '<welcome file="welcome.html"/><options customize="never" require-scripts="false"/>'
        '<domains enable_localSystem="true" enable_currentUserHome="false" enable_anywhere="false"/>'
        '<choices-outline><line choice="default"/></choices-outline>'
        '<choice id="default" visible="false"><pkg-ref id="com.ioline.bundle.vst3"/></choice>'
        f'<pkg-ref id="com.ioline.bundle.vst3" version="{args.version}" onConclusion="none">'
        'ioline-vst3.pkg</pkg-ref></installer-gui-script>\n', encoding="utf-8")
    output = args.output.resolve()
    output.mkdir(parents=True, exist_ok=True)
    installer = output / f"ioline-bundle-{args.version}-beta-macOS.pkg"
    command = ["productbuild", "--distribution", distribution, "--package-path", work, "--resources", resources]
    if args.installer_identity:
        command.extend(["--sign", args.installer_identity])
    run(*command, installer)
    shutil.copy2(manifest_path, installer.with_suffix(".manifest.json"))
    digest = hashlib.sha256(installer.read_bytes()).hexdigest()
    installer.with_suffix(".pkg.sha256").write_text(f"{digest}  {installer.name}\n", encoding="ascii")
    print(f"Built: {installer}")
    print("Test the installer on macOS before publishing. Public distribution also needs notarization.")


if __name__ == "__main__":
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError, plistlib.InvalidFileException) as exc:
        print(f"Bundle build failed: {exc}", file=sys.stderr)
        sys.exit(1)
