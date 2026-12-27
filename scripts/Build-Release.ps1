param([string]$ReleaseDirectory)

$ErrorActionPreference = "Stop"
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot "..")).Path
$version = (Get-Content -Raw -LiteralPath (Join-Path $root "package.json") | ConvertFrom-Json).version
if (-not $ReleaseDirectory) { $ReleaseDirectory = Join-Path $root "releases\v$version" }
New-Item -ItemType Directory -Path $ReleaseDirectory -Force | Out-Null
$release = (Resolve-Path -LiteralPath $ReleaseDirectory).Path
if ($version -ne "0.2.2") { throw "Expected package version 0.2.2; found $version" }

$executable = Join-Path $root "src-tauri\target\release\ai-city.exe"
$installer = Join-Path $root "src-tauri\target\release\bundle\nsis\AI City of My Computer_${version}_x64-setup.exe"
foreach ($path in @($executable, $installer)) {
    if (-not (Test-Path -LiteralPath $path -PathType Leaf)) { throw "Missing build output: $path" }
}

$installerName = "AI-City-of-My-Computer-Setup-v$version.exe"
$portableName = "AI-City-of-My-Computer-Portable-v$version.zip"
$sourceName = "AI-City-of-My-Computer-Source-v$version.zip"
$installerOutput = Join-Path $release $installerName
$portableOutput = Join-Path $release $portableName
$sourceOutput = Join-Path $release $sourceName
Copy-Item -LiteralPath $installer -Destination $installerOutput -Force

$tempRoot = [IO.Path]::GetFullPath([IO.Path]::GetTempPath())
$stage = [IO.Path]::GetFullPath((Join-Path $tempRoot "ai-city-release-stage-$PID"))
if (-not $stage.StartsWith($tempRoot, [StringComparison]::OrdinalIgnoreCase)) { throw "Unsafe staging path" }

try {
    New-Item -ItemType Directory -Path $stage -Force | Out-Null
    Copy-Item -LiteralPath $executable -Destination (Join-Path $stage "AI City of My Computer.exe")
    foreach ($name in @("README.md", "BUILD.md", "CHANGELOG.md", "RELEASE_NOTES.md", "TEST_REPORT.md", "THIRD_PARTY_NOTICES.md", "USER_GUIDE.md")) {
        $source = Join-Path $root $name
        if (-not (Test-Path -LiteralPath $source -PathType Leaf)) { throw "Missing portable document: $name" }
        Copy-Item -LiteralPath $source -Destination (Join-Path $stage $name)
    }
    if (Test-Path -LiteralPath $portableOutput) { Remove-Item -LiteralPath $portableOutput -Force }
    Compress-Archive -Path (Join-Path $stage "*") -DestinationPath $portableOutput -CompressionLevel Optimal
} finally {
    if (Test-Path -LiteralPath $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
}

if (Test-Path -LiteralPath $sourceOutput) { Remove-Item -LiteralPath $sourceOutput -Force }
& git -C $root archive --format=zip --prefix="AI-City-of-My-Computer-v$version/" --output=$sourceOutput HEAD -- . ":(exclude)releases"
if ($LASTEXITCODE -ne 0) { throw "git archive failed with exit code $LASTEXITCODE" }

$checksumPath = Join-Path $release "SHA256SUMS.txt"
@($installerName, $portableName, $sourceName) | ForEach-Object {
    $hash = (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $release $_)).Hash
    "$hash *$_"
} | Set-Content -LiteralPath $checksumPath -Encoding ascii

[pscustomobject]@{
    Version = $version
    Installer = $installerOutput
    Portable = $portableOutput
    Source = $sourceOutput
    Checksums = $checksumPath
}
