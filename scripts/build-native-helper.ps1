$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root "native\WorkspaceX.NativeHelper.cs"
$outDir = Join-Path $root "resources"
$outExe = Join-Path $outDir "WorkspaceX.NativeHelper.exe"

if (-not (Test-Path $outDir)) {
  New-Item -ItemType Directory -Path $outDir -Force | Out-Null
}

$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {
  throw "64-bit .NET Framework csc.exe not found at $csc"
}

& $csc /nologo /target:exe /optimize+ /platform:x64 `
  /r:System.Drawing.dll `
  /r:System.Security.dll `
  /r:System.Web.Extensions.dll `
  /r:Microsoft.CSharp.dll `
  /out:$outExe $src

if ($LASTEXITCODE -ne 0) {
  throw "Failed to compile WorkspaceX.NativeHelper.exe"
}

Write-Host "Built native helper: $outExe"
