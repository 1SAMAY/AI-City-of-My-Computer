param([string]$ReleaseDirectory)

$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")).Path
$version = (Get-Content -Raw -LiteralPath (Join-Path $root "package.json") | ConvertFrom-Json).version
if (-not $ReleaseDirectory) { $ReleaseDirectory = Join-Path $root "releases\v$version" }
$release = (Resolve-Path -LiteralPath $ReleaseDirectory).Path
$installerName = "AI-City-of-My-Computer-Setup-v$version.exe"
$portableName = "AI-City-of-My-Computer-Portable-v$version.zip"
$sourceName = "AI-City-of-My-Computer-Source-v$version.zip"
$checksumsPath = Join-Path $release "SHA256SUMS.txt"
$artifacts = @($installerName, $portableName, $sourceName)

foreach ($name in @($artifacts + "SHA256SUMS.txt")) {
    if (-not (Test-Path -LiteralPath (Join-Path $release $name) -PathType Leaf)) {
        throw "Missing release file: $name"
    }
}

$expectedHashes = @{}
foreach ($line in Get-Content -LiteralPath $checksumsPath) {
    if ($line -match '^([0-9A-Fa-f]{64})\s+\*?(.+)$') {
        $expectedHashes[$Matches[2]] = $Matches[1].ToUpperInvariant()
    }
}
foreach ($name in $artifacts) {
    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $release $name)).Hash
    if ($expectedHashes[$name] -ne $actual) { throw "SHA-256 mismatch or missing entry: $name" }
}
if ($expectedHashes.Count -ne $artifacts.Count) { throw "SHA256SUMS.txt must contain exactly the three v$version release artifacts" }

$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$extract = [IO.Path]::GetFullPath((Join-Path $tempRoot "ai-city-release-test-$PID"))
if (-not $extract.StartsWith($tempRoot, [StringComparison]::OrdinalIgnoreCase)) { throw "Unsafe extraction path" }

$portableSignature = $null
try {
    $portableRoot = Join-Path $extract "portable"
    $sourceRoot = Join-Path $extract "source"
    New-Item -ItemType Directory -Path $portableRoot -Force | Out-Null
    New-Item -ItemType Directory -Path $sourceRoot -Force | Out-Null
    Expand-Archive -LiteralPath (Join-Path $release $portableName) -DestinationPath $portableRoot -Force
    foreach ($name in @("AI City of My Computer.exe", "README.md", "BUILD.md", "CHANGELOG.md", "RELEASE_NOTES.md", "TEST_REPORT.md", "THIRD_PARTY_NOTICES.md", "USER_GUIDE.md")) {
        if (-not (Test-Path -LiteralPath (Join-Path $portableRoot $name) -PathType Leaf)) {
            throw "Portable package is missing: $name"
        }
    }
    $portableSignature = (Get-AuthenticodeSignature -LiteralPath (Join-Path $portableRoot "AI City of My Computer.exe")).Status

    Expand-Archive -LiteralPath (Join-Path $release $sourceName) -DestinationPath $sourceRoot -Force
    $sourceFolder = Get-ChildItem -LiteralPath $sourceRoot -Directory | Select-Object -First 1
    if (-not $sourceFolder) { throw "Source package has no root directory" }
    foreach ($name in @("package.json", "package-lock.json", "src", "src-tauri", "docs", "README.md")) {
        if (-not (Test-Path -LiteralPath (Join-Path $sourceFolder.FullName $name))) { throw "Source package is missing: $name" }
    }
    $sourceVersion = (Get-Content -Raw -LiteralPath (Join-Path $sourceFolder.FullName "package.json") | ConvertFrom-Json).version
    if ($sourceVersion -ne $version) { throw "Source package version mismatch: $sourceVersion" }
    foreach ($name in @("node_modules", "dist", ".git", ".frontend-test", "releases")) {
        if (Test-Path -LiteralPath (Join-Path $sourceFolder.FullName $name)) { throw "Source package contains excluded build data: $name" }
    }
    if (Test-Path -LiteralPath (Join-Path $sourceFolder.FullName "src-tauri\target")) {
        throw "Source package contains excluded Rust build output: src-tauri\target"
    }
} finally {
    if (Test-Path -LiteralPath $extract) { Remove-Item -LiteralPath $extract -Recurse -Force }
}

[pscustomobject]@{
    Result = "PASS"
    InstallerSignature = (Get-AuthenticodeSignature -LiteralPath (Join-Path $release $installerName)).Status.ToString()
    PortableSignature = $portableSignature.ToString()
    Checksums = "PASS"
    PortableContents = "PASS"
    SourceContents = "PASS"
}
