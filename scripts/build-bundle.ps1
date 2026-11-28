#Requires -Version 5.1
<#
.SYNOPSIS
Collect the five Windows VST3 plugins and build the ioline bundle installer.
.DESCRIPTION
Requires Inno Setup 6.3+ to compile. Without -SourceDirectory, downloads the
rolling latest VST3 ZIP from each repository in plugins.json. With it, uses
local plugin bundles instead. Each run uses an isolated staging directory.
-PrepareOnly stages files and writes a provenance manifest without compiling.
#>
[CmdletBinding()]
param(
    [ValidatePattern('^\d+\.\d+\.\d+(?:-[A-Za-z0-9.-]+)?$')]
    [string]$Version = '0.1.0-beta',
    [string]$SourceDirectory,
    [string]$OutputDirectory = (Join-Path $PSScriptRoot '..\artifacts'),
    [string]$CompilerPath,
    [switch]$PrepareOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$plugins = @(Get-Content -LiteralPath (Join-Path $PSScriptRoot 'plugins.json') -Raw | ConvertFrom-Json)
if ($SourceDirectory) {
    $SourceDirectory = (Resolve-Path -LiteralPath $SourceDirectory).Path
}

# Fail before downloading if the requested compiler is unavailable.
if (-not $PrepareOnly) {
    if (-not $CompilerPath) {
        $command = Get-Command 'ISCC.exe' -ErrorAction SilentlyContinue
        if ($command) { $CompilerPath = $command.Source }
        if (-not $CompilerPath) {
            foreach ($base in @(${env:ProgramFiles(x86)}, $env:ProgramFiles)) {
                if ($base) {
                    $candidate = Join-Path $base 'Inno Setup 6\ISCC.exe'
                    if (Test-Path -LiteralPath $candidate -PathType Leaf) { $CompilerPath = $candidate; break }
                }
            }
        }
    }
    if (-not $CompilerPath -or -not (Test-Path -LiteralPath $CompilerPath -PathType Leaf)) {
        throw 'Install Inno Setup 6.3+ from https://jrsoftware.org/isdl.php or pass -CompilerPath. Use -PrepareOnly to stage without compiling.'
    }
    $CompilerPath = (Resolve-Path -LiteralPath $CompilerPath).Path
}

$buildRoot = Join-Path $PSScriptRoot '..\.bundle-build'
$runDirectory = Join-Path $buildRoot ([Guid]::NewGuid().ToString('N'))
$stage = Join-Path $runDirectory 'VST3'
$null = New-Item -ItemType Directory -Path $stage -Force
$stage = (Resolve-Path -LiteralPath $stage).Path
$null = New-Item -ItemType Directory -Path $OutputDirectory -Force
$OutputDirectory = (Resolve-Path -LiteralPath $OutputDirectory).Path
$records = @()

function Find-Plugin([string]$Root, [string]$Id) {
    # Both a single .vst3 DLL and a modern .vst3 directory are supported.
    # Exclude DLLs nested inside a .vst3 directory: those are its payload.
    $matches = @(Get-ChildItem -LiteralPath $Root -Recurse -Force |
        Where-Object { $_.Name -ieq "$Id.vst3" -and (Split-Path -Path $_.FullName -Parent) -notmatch '\.vst3(?:[\\/]|$)' })
    if ($matches.Count -ne 1) {
        throw "Expected exactly one $Id.vst3 in '$Root'; found $($matches.Count)."
    }
    return $matches[0]
}

foreach ($plugin in $plugins) {
    $archiveHash = $null
    $origin = $SourceDirectory
    if (-not $SourceDirectory) {
        $archive = Join-Path $runDirectory ($plugin.id + '.zip')
        $extract = Join-Path $runDirectory $plugin.id
        Write-Host "Downloading $($plugin.id)..."
        [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
        Invoke-WebRequest -Uri $plugin.windowsArchive -OutFile $archive -UseBasicParsing
        $archiveHash = (Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash
        Expand-Archive -LiteralPath $archive -DestinationPath $extract
        $origin = $plugin.windowsArchive
        $bundle = Find-Plugin $extract $plugin.id
    } else {
        $bundle = Find-Plugin $SourceDirectory $plugin.id
    }

    $binaries = @($bundle)
    if ($bundle.PSIsContainer) {
        $windowsPayload = Join-Path $bundle.FullName 'Contents\x86_64-win'
        if (-not (Test-Path -LiteralPath $windowsPayload -PathType Container)) {
            throw "$($bundle.FullName) has no Contents\x86_64-win payload. Supply a Windows x64 build."
        }
        $binaries = @(Get-ChildItem -LiteralPath $windowsPayload -Filter '*.vst3' -File)
    }
    if ($binaries.Count -eq 0) { throw "No Windows module found in $($bundle.FullName)." }
    foreach ($binary in $binaries) {
        $stream = [IO.File]::OpenRead($binary.FullName)
        try {
            if ($stream.ReadByte() -ne 0x4D -or $stream.ReadByte() -ne 0x5A) {
                throw "Not a Windows PE binary: $($binary.FullName)"
            }
        } finally { $stream.Dispose() }
    }
    Copy-Item -LiteralPath $bundle.FullName -Destination (Join-Path $stage $bundle.Name) -Recurse
    $records += [ordered]@{ plugin = $plugin.id; source = $origin; archiveSha256 = $archiveHash; bundle = $bundle.Name }
}

$files = @(Get-ChildItem -LiteralPath $stage -Recurse -File | ForEach-Object {
    [ordered]@{ path = $_.FullName.Substring($stage.Length + 1); sha256 = (Get-FileHash -LiteralPath $_.FullName -Algorithm SHA256).Hash }
})
$manifest = Join-Path $runDirectory 'bundle-manifest.json'
[ordered]@{ version = $Version; status = 'beta'; plugins = $records; files = $files } |
    ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $manifest -Encoding UTF8

if ($PrepareOnly) {
    Write-Host "Prepared $($plugins.Count) plugins: $stage"
    Write-Host "Provenance and SHA-256 hashes: $manifest"
    return
}

& $CompilerPath "/DBundleVersion=$Version" "/DStageDir=$stage" "/DOutputDir=$OutputDirectory" (Join-Path $PSScriptRoot 'ioline-bundle.iss')
if ($LASTEXITCODE -ne 0) { throw "Inno Setup failed with exit code $LASTEXITCODE. Staged files remain at $stage" }
$installer = Join-Path $OutputDirectory "ioline-bundle-$Version-Windows.exe"
if (-not (Test-Path -LiteralPath $installer -PathType Leaf)) { throw "Compiler did not create $installer" }
Copy-Item -LiteralPath $manifest -Destination (Join-Path $OutputDirectory "ioline-bundle-$Version-Windows.manifest.json")
$hash = (Get-FileHash -LiteralPath $installer -Algorithm SHA256).Hash.ToLowerInvariant()
Set-Content -LiteralPath "$installer.sha256" -Value "$hash  $([IO.Path]::GetFileName($installer))" -Encoding ASCII
Write-Host "Built: $installer"
Write-Host 'All plugins are beta. Test installation and removal in a Windows VM before publishing.'
