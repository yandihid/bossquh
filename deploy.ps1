# ==============================================================================
# Bossquh CRM — Production Deployment Script (Cloud Run + Firebase Hosting)
# ==============================================================================
$ErrorActionPreference = "Stop"

Write-Host "=== [1/5] Memeriksa Autentikasi CLI ===" -ForegroundColor Cyan
try {
    $null = gcloud auth print-access-token 2>$null
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Sesi gcloud kadaluarsa. Membuka login gcloud..." -ForegroundColor Yellow
        gcloud auth login
    }
} catch {
    Write-Host "Menjalankan gcloud auth login..." -ForegroundColor Yellow
    gcloud auth login
}

Write-Host "Memastikan project gcloud diset ke 'bossquh'..." -ForegroundColor Cyan
gcloud config set project bossquh

Write-Host "=== [2/5] Build Frontend & Backend ===" -ForegroundColor Cyan
npm --prefix backend run build
npm --prefix frontend run build

Write-Host "=== [3/5] Deploy Cloud Run API (bossquh-api) ===" -ForegroundColor Cyan
gcloud run deploy bossquh-api `
    --source ./backend `
    --region=us-central1 `
    --min-instances=0 `
    --max-instances=2 `
    --memory=512Mi `
    --cpu=1 `
    --timeout=30s `
    --allow-unauthenticated `
    --project=bossquh

Write-Host "Mengonfigurasi Environment Variables Cloud Run..." -ForegroundColor Cyan
gcloud run services update bossquh-api `
    --set-env-vars="CORS_ORIGIN=https://bossquh.web.app,FRONTEND_URL=https://bossquh.web.app,FIREBASE_PROJECT_ID=bossquh" `
    --region=us-central1 `
    --project=bossquh

Write-Host "=== [4/5] Deploy Firestore Rules & Indexes ===" -ForegroundColor Cyan
firebase deploy --only firestore:rules,firestore:indexes --project bossquh

Write-Host "=== [5/5] Deploy Firebase Hosting ===" -ForegroundColor Cyan
firebase deploy --only hosting --project bossquh

Write-Host "=== DEPLOYMENT SELESAI DENGAN SUKSES! ===" -ForegroundColor Green
Write-Host "Aplikasi Live: https://bossquh.web.app" -ForegroundColor Green
