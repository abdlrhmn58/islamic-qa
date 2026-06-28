# Full Re-ingestion Pipeline (after Jina top-up)
# Run from F:\Islamic_QA:  .\scripts\reingest-all.ps1

$env:JINA_API_KEY    = (Get-Content "F:\Islamic_QA\apps\web\.env.local" | Select-String "^JINA_API_KEY=(.+)$" | ForEach-Object { $_.Matches[0].Groups[1].Value })
$env:OPENAI_API_KEY  = (Get-Content "F:\Islamic_QA\apps\web\.env.local" | Select-String "^OPENAI_API_KEY=(.+)$" | ForEach-Object { $_.Matches[0].Groups[1].Value })
$env:QDRANT_URL      = "http://localhost:6333"
$env:QDRANT_COLLECTION_NAME = "islamic_qa"

Write-Host "=== Step 0: Check Jina AI ===" -ForegroundColor Cyan
& "F:\Islamic_QA\node_modules\.bin\tsx.cmd" "F:\Islamic_QA\scripts\check-jina-balance.ts"
if ($LASTEXITCODE -ne 0) { Write-Host "❌ Jina مش شغال — ادفع الرصيد الأول" -ForegroundColor Red; exit 1 }

Write-Host ""
Write-Host "=== Step 1: Embed Quran + Hadith (45,894 chunks) ===" -ForegroundColor Cyan
Set-Location "F:\Islamic_QA"
& "F:\Islamic_QA\node_modules\.bin\tsx.cmd" "scripts/embed-data.ts"
if ($LASTEXITCODE -ne 0) { Write-Host "❌ embed-data فشل" -ForegroundColor Red; exit 1 }

Write-Host ""
Write-Host "=== Step 2: Ingest Quran + Hadith to Qdrant ===" -ForegroundColor Cyan
& "F:\Islamic_QA\node_modules\.bin\tsx.cmd" "scripts/ingest-data.ts"
if ($LASTEXITCODE -ne 0) { Write-Host "❌ ingest-data فشل" -ForegroundColor Red; exit 1 }

Write-Host ""
Write-Host "=== Step 3: Embed Tafseer (26,264 chunks) ===" -ForegroundColor Cyan
& "F:\Islamic_QA\node_modules\.bin\tsx.cmd" "scripts/embed-tafseer.ts"
if ($LASTEXITCODE -ne 0) { Write-Host "❌ embed-tafseer فشل" -ForegroundColor Red; exit 1 }

Write-Host ""
Write-Host "=== Step 4: Ingest Tafseer to Qdrant ===" -ForegroundColor Cyan
& "F:\Islamic_QA\node_modules\.bin\tsx.cmd" "scripts/ingest-tafseer.ts"
if ($LASTEXITCODE -ne 0) { Write-Host "❌ ingest-tafseer فشل" -ForegroundColor Red; exit 1 }

Write-Host ""
Write-Host "=== Step 5: Embed + Ingest Seerah & Fatwas (63 chunks) ===" -ForegroundColor Cyan
& "F:\Islamic_QA\node_modules\.bin\tsx.cmd" "scripts/embed-new-sources.ts"
& "F:\Islamic_QA\node_modules\.bin\tsx.cmd" "scripts/ingest-new-sources.ts"

Write-Host ""
Write-Host "=== DONE ===" -ForegroundColor Green
$r = Invoke-WebRequest -Uri "http://localhost:6333/collections/islamic_qa" | ConvertFrom-Json
Write-Host "Total points in Qdrant: $($r.result.points_count)"
