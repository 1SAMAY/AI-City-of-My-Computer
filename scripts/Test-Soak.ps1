param(
    [Parameter(Mandatory = $true)][string]$Executable,
    [int]$Minutes = 30,
    [int]$SampleSeconds = 10,
    [string]$OutputPath,
    [switch]$Hidden
)

$ErrorActionPreference = "Stop"
if (-not $OutputPath) { $OutputPath = Join-Path $PSScriptRoot "..\reports\soak-result.json" }
if ($Minutes -lt 1 -or $SampleSeconds -lt 1) { throw "Minutes and SampleSeconds must both be positive." }
$exe = (Resolve-Path -LiteralPath $Executable).Path
$start = @{ FilePath = $exe; PassThru = $true }
if ($Hidden) { $start.WindowStyle = "Hidden" }
$process = Start-Process @start
$samples = @()
try {
    $deadline = (Get-Date).AddMinutes($Minutes)
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds $SampleSeconds
        $process.Refresh()
        if ($process.HasExited) { throw "AI City exited during the soak test with code $($process.ExitCode)." }
        $samples += [pscustomobject]@{
            At = (Get-Date).ToUniversalTime().ToString("o")
            WorkingSetMb = [math]::Round($process.WorkingSet64 / 1MB, 1)
            CpuSeconds = [math]::Round($process.TotalProcessorTime.TotalSeconds, 2)
        }
    }
} finally {
    if (-not $process.HasExited) {
        $null = $process.CloseMainWindow()
        if (-not $process.WaitForExit(5000)) { Stop-Process -Id $process.Id }
    }
}

$workingSets = @($samples | ForEach-Object WorkingSetMb)
$result = [pscustomobject]@{
    TestedAt = (Get-Date).ToUniversalTime().ToString("o")
    DurationMinutes = $Minutes
    Samples = $samples.Count
    Result = "PASS"
    InitialWorkingSetMb = $workingSets[0]
    FinalWorkingSetMb = $workingSets[-1]
    MaximumWorkingSetMb = ($workingSets | Measure-Object -Maximum).Maximum
}
$result | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $OutputPath -Encoding utf8
$result
