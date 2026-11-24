<#
.SYNOPSIS
    اسکریپت همگام‌سازی یکپارچه مغز مرکزی مگامن (Megaman Central Core Sync Script)
.DESCRIPTION
    همگام‌سازی قوانین سراسری و اسناد هسته بین دو سیستم با استفاده از گیت و بررسی سلامت لینک‌ها.
.PARAMETER Mode
    حالت عملیاتی: pull (دریافت آخرین نسخه و اعتبارسنجی) یا push (استیج و ثبت تغییرات)
#>
param (
    [Parameter(Mandatory = $true)]
    [ValidateSet('pull', 'push')]
    [string]$Mode
)

$ErrorActionPreference = 'Stop'
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ScriptDir

$UserProfile = $env:USERPROFILE
$GeminiMdPath = "$UserProfile\.gemini\GEMINI.md"
$McpConfigPath = "$UserProfile\.gemini\config\mcp_config.json"
$CodexAgentsPath = "$UserProfile\.codex\AGENTS.md"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   🤖 MEGAMAN CENTRAL CORE SYNC TOOL — Mode: $Mode" -ForegroundColor Cyan
Write-Host "   Repository: $ScriptDir" -ForegroundColor Gray
Write-Host "==========================================================" -ForegroundColor Cyan

if ($Mode -eq 'pull') {
    Write-Host "`n[1/3] Checking Git Remote..." -ForegroundColor Yellow
    $remotes = git remote -v
    if ($remotes) {
        Write-Host "Pulling latest changes from remote..." -ForegroundColor Green
        git pull --rebase
    } else {
        Write-Host "No Git remote configured yet for mega-records-core. Skipping network pull." -ForegroundColor DarkYellow
    }

    Write-Host "`n[2/3] Validating Antigravity Global Directives (~/.gemini/GEMINI.md)..." -ForegroundColor Yellow
    if (Test-Path $GeminiMdPath) {
        $geminiContent = Get-Content $GeminiMdPath -Raw
        if ($geminiContent -match 'MEGAMAN CENTRAL CORE') {
            Write-Host "✔ GEMINI.md is present and contains Megaman directives." -ForegroundColor Green
        } else {
            Write-Host "⚠ Warning: GEMINI.md exists but might not have the Megaman directive." -ForegroundColor Red
        }
    } else {
        Write-Host "❌ Error: GEMINI.md not found at $GeminiMdPath" -ForegroundColor Red
    }

    Write-Host "`n[3/3] Validating MCP Configuration (~/.gemini/config/mcp_config.json)..." -ForegroundColor Yellow
    if (Test-Path $McpConfigPath) {
        try {
            $json = Get-Content $McpConfigPath -Raw | ConvertFrom-Json
            if ($json.mcpServers.drive -and $json.mcpServers.docs) {
                Write-Host "✔ Google Drive and Docs MCP servers configured properly." -ForegroundColor Green
            } else {
                Write-Host "⚠ Warning: Missing drive or docs server in mcp_config.json." -ForegroundColor Yellow
            }
        } catch {
            Write-Host "❌ Error parsing mcp_config.json: $_" -ForegroundColor Red
        }
    } else {
        Write-Host "❌ Error: mcp_config.json not found." -ForegroundColor Red
    }

    Write-Host "`n✅ Pull and health verification completed!" -ForegroundColor Cyan
}

if ($Mode -eq 'push') {
    Write-Host "`n[1/3] Inspecting Git status..." -ForegroundColor Yellow
    git status --short

    Write-Host "`n[2/3] Staging files..." -ForegroundColor Yellow
    git add -A

    $status = git status --porcelain
    if ($status) {
        $timestamp = (Get-Date).ToString("yyyy-MM-dd HH:mm:ss")
        $commitMsg = "docs(core): sync megaman central core - $timestamp"
        git commit -m $commitMsg
        Write-Host "✔ Committed changes: $commitMsg" -ForegroundColor Green

        Write-Host "`n[3/3] Pushing to remote repository..." -ForegroundColor Yellow
        $remotes = git remote -v
        if ($remotes) {
            git push
            Write-Host "✔ Successfully pushed to remote repository." -ForegroundColor Green
        } else {
            Write-Host "ℹ No remote repository configured yet. Local commit preserved." -ForegroundColor DarkYellow
        }
    } else {
        Write-Host "✔ Working tree is clean. Nothing to commit." -ForegroundColor Green
    }

    Write-Host "`n✅ Push and sync completed!" -ForegroundColor Cyan
}
