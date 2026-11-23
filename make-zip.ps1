#Requires -Version 5.1
<#
.SYNOPSIS
    Packs the School of Testing into a zip, skipping everything matched by .gitignore.
.EXAMPLE
    .\make-zip.ps1
    .\make-zip.ps1 -OutFile C:\temp\school.zip
#>
param(
    [string]$OutFile
)

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$folderName = Split-Path $root -Leaf

if (-not $OutFile) {
    $OutFile = Join-Path $root ("dist\{0}-{1}.zip" -f $folderName, (Get-Date -Format 'yyyy-MM-dd'))
}
$OutFile = [System.IO.Path]::GetFullPath($OutFile)
New-Item -ItemType Directory -Force -Path (Split-Path $OutFile -Parent) | Out-Null

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
    throw 'git is required (used to evaluate .gitignore rules exactly).'
}

# Use git's own ignore engine; a throwaway git dir makes this work even if the folder is not a repo.
$tempGitDir = $null
$gitArgs = @('-C', $root)
# cmd swallows git's stderr. With ErrorAction Stop, 2>$null turns that message into a terminating error.
cmd /c "git -C `"$root`" rev-parse --is-inside-work-tree >nul 2>&1" | Out-Null
if ($LASTEXITCODE -ne 0) {
    $tempGitDir = Join-Path ([System.IO.Path]::GetTempPath()) ("zipgit-" + [guid]::NewGuid())
    git init --quiet --bare $tempGitDir | Out-Null
    $gitArgs = @("--git-dir=$tempGitDir", "--work-tree=$root")
}

try {
    $files = git @gitArgs -c core.quotepath=off ls-files --cached --others --exclude-standard
    if ($LASTEXITCODE -ne 0) { throw 'git ls-files failed.' }
}
finally {
    if ($tempGitDir) { Remove-Item $tempGitDir -Recurse -Force -ErrorAction SilentlyContinue }
}

$files = @($files | Where-Object { $_ -and (Join-Path $root $_) -ne $OutFile -and $_ -notlike '*.zip' })
if (-not $files) { throw 'No files to pack.' }

Write-Host 'Writing the reading copy...'
& node (Join-Path $root 'scripts\reader.js')
if ($LASTEXITCODE -ne 0) { throw 'Reading-copy export failed (node scripts/reader.js).' }
foreach ($rel in @(Get-ChildItem -Path (Join-Path $root 'reading') -Filter 'security-school-*.html' -File | ForEach-Object { "reading/$($_.Name)" })) {
    if ($files -notcontains $rel) { $files += $rel }
}

Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
if (Test-Path $OutFile) { Remove-Item $OutFile -Force }

$zip = [System.IO.Compression.ZipFile]::Open($OutFile, [System.IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($rel in $files) {
        # Forward slashes so macOS Archive Utility recreates folders correctly.
        $entryName = "$folderName/$($rel -replace '\\', '/')"
        [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile(
            $zip, (Join-Path $root $rel), $entryName,
            [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
}
finally {
    $zip.Dispose()
}

$size = '{0:N0} KB' -f ((Get-Item $OutFile).Length / 1KB)
Write-Host "Created $OutFile ($($files.Count) files, $size)"
