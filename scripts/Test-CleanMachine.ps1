param(
    [string]$ReleaseDirectory,
    [string]$OutputPath
)

$ErrorActionPreference = "Stop"
if (-not $ReleaseDirectory) {
    $version = (Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot "..\package.json") | ConvertFrom-Json).version
    $ReleaseDirectory = Join-Path $PSScriptRoot "..\releases\v$version"
}
if (-not $OutputPath) { $OutputPath = Join-Path $PSScriptRoot "..\reports\clean-machine-result.json" }
if (-not [Environment]::Is64BitOperatingSystem) { throw "AI City requires 64-bit Windows." }
$build = [Environment]::OSVersion.Version.Build
$target = if ($build -ge 22000) { "Windows 11" } elseif ($build -ge 10240) { "Windows 10" } else { throw "Unsupported Windows build: $build" }
$releaseResult = & (Join-Path $PSScriptRoot "Test-Release.ps1") -ReleaseDirectory $ReleaseDirectory

$result = [pscustomobject]@{
    TestedAt = (Get-Date).ToUniversalTime().ToString("o")
    Target = $target
    Build = $build
    Architecture = "x64"
    ReleaseIntegrity = $releaseResult.Result
    InstallerSignature = $releaseResult.InstallerSignature
    PortableSignature = $releaseResult.PortableSignature
    ManualChecksRequired = @(
        "Install and launch without Node.js or Rust installed",
        "Launch portable executable without installation",
        "Confirm Win32 and packaged inventory plus reliable-only activity matching",
        "Confirm separated square plots, v0.1.1/legacy fallbacks, cameras, search, filters, privacy, quality, backup, and diagnostics",
        "Confirm render-scale and frame-rate options apply live at the target resolution and Windows scaling",
        "Confirm minimize stops rendering and restore resumes normally",
        "Disconnect networking and repeat launch",
        "Uninstall and confirm only AI City files are removed"
    )
}
$result | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $OutputPath -Encoding utf8
$result
