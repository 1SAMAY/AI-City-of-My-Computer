param([string]$ReleaseDirectory)

$ErrorActionPreference = "Stop"
if (-not $ReleaseDirectory) { $ReleaseDirectory = Join-Path $PSScriptRoot "..\releases" }
$release = (Resolve-Path -LiteralPath $ReleaseDirectory).Path
$installerName = "AI-City-of-My-Computer-0.1.0-x64-Setup.exe"
$portableName = "AI-City-of-My-Computer-0.1.0-x64-Portable.zip"
$checksumsPath = Join-Path $release "SHA256SUMS.txt"
$expectedFiles = @($installerName, $portableName, "SHA256SUMS.txt")
foreach ($name in $expectedFiles) {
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
foreach ($name in @($installerName, $portableName)) {
    $actual = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $release $name)).Hash
    if ($expectedHashes[$name] -ne $actual) { throw "SHA-256 mismatch: $name" }
}

$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$extract = [IO.Path]::GetFullPath((Join-Path $tempRoot "ai-city-release-test-$PID"))
if (-not $extract.StartsWith($tempRoot, [StringComparison]::OrdinalIgnoreCase)) {
    throw "Unsafe temporary extraction path"
}
try {
    New-Item -ItemType Directory -Path $extract -Force | Out-Null
    Expand-Archive -LiteralPath (Join-Path $release $portableName) -DestinationPath $extract -Force
    foreach ($name in @("AI City of My Computer.exe", "README.md", "BUILD.md", "RELEASE_NOTES.md", "TEST-REPORT.md", "THIRD_PARTY_NOTICES.md", "USER_GUIDE.md")) {
        if (-not (Test-Path -LiteralPath (Join-Path $extract $name) -PathType Leaf)) {
            throw "Portable package is missing: $name"
        }
    }
    $portableSignature = (Get-AuthenticodeSignature -LiteralPath (Join-Path $extract "AI City of My Computer.exe")).Status
} finally {
    if (Test-Path -LiteralPath $extract) { Remove-Item -LiteralPath $extract -Recurse -Force }
}

[pscustomobject]@{
    Result = "PASS"
    InstallerSignature = (Get-AuthenticodeSignature -LiteralPath (Join-Path $release $installerName)).Status.ToString()
    PortableSignature = $portableSignature.ToString()
    Checksums = "PASS"
    PortableContents = "PASS"
}
