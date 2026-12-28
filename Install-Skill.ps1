#requires -Version 7.0
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)][ValidateNotNullOrEmpty()][string] $ProjectPath,
    [Parameter(Mandatory)][ValidatePattern('^v[0-9]+\.[0-9]+\.[0-9]+$')][string] $Release,
    [Parameter(Mandatory)][ValidateNotNullOrEmpty()][string] $Language,
    [switch] $Update
)
$ErrorActionPreference = 'Stop'
$Installer = Join-Path $PSScriptRoot 'Install-Skill.mjs'
$Arguments = @('--project', $ProjectPath, '--release', $Release, '--agent', 'copilot', '--language', $Language)
if ($Update) { $Arguments += '--update' }
if (-not $PSCmdlet.ShouldProcess($ProjectPath, 'Install the OpenSpec drift audit skill')) { $Arguments += '--dry-run' }
& node $Installer @Arguments
if ($LASTEXITCODE -ne 0) { throw 'Installation failed. Read the installer diagnostic above.' }
