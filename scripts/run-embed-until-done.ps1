# Run process:embed repeatedly until all chunks are embedded (resume-safe)
Set-Location F:\Islamic_QA

# Load .env
Get-Content ".env" | Where-Object { $_ -match '^[A-Za-z]' -and $_ -notmatch '^#' } | ForEach-Object {
    $parts = $_ -split '=', 2
    if ($parts.Count -eq 2) { [Environment]::SetEnvironmentVariable($parts[0].Trim(), $parts[1].Trim(), "Process") }
}

$maxRuns = 30
$run = 0

while ($run -lt $maxRuns) {
    $run++
    Write-Host "=== Run $run / $maxRuns ===" -ForegroundColor Cyan

    $output = npm run process:embed 2>&1 | Tee-Object -Variable outputLines | Out-String

    if ($output -match "All chunks already embedded") {
        Write-Host "✅ All done!" -ForegroundColor Green
        break
    }

    if ($output -match "Embedding complete") {
        Write-Host "✅ Embedding complete!" -ForegroundColor Green
        break
    }

    if ($output -match "❌") {
        Write-Host "⚠️  Batch hit an error — re-running to resume..." -ForegroundColor Yellow
        Start-Sleep -Seconds 5
    }
}

Write-Host "Script finished after $run run(s)."
