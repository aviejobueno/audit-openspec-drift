#requires -Version 7.0
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)]
    [ValidateNotNullOrEmpty()]
    [string] $ProjectPath,
    [switch] $Update
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$root = (Get-Item -LiteralPath $ProjectPath -Force).FullName
if (-not (Test-Path -LiteralPath (Join-Path $root 'openspec') -PathType Container)) {
    throw 'Select the root of an existing OpenSpec project.'
}

$skill = 'audit-openspec-drift'
$source = Join-Path $PSScriptRoot ".github/skills/$skill"
$destination = Join-Path $root ".github/skills/$skill"
if ($source -eq $destination) {
    throw 'This checkout already contains the skill. Select the target application repository.'
}
$files = @(
    'SKILL.md'
    'references/historical.md'
    'references/multitenant.md'
    'scripts/audit.mjs'
    'scripts/behavior.mjs'
    'scripts/read-trx.ps1'
    'scripts/reports.mjs'
    'scripts/plan.mjs'
)

function Test-SkillDestination {
    param([string] $Path)
    if (Test-Path -LiteralPath $Path) {
        $item = Get-Item -LiteralPath $Path -Force
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw "Refusing to install through a link or junction at $Path"
        }
    }
}

foreach ($relative in @('.github', '.github/skills', ".github/skills/$skill", ".github/skills/$skill/references", ".github/skills/$skill/scripts")) {
    Test-SkillDestination (Join-Path $root $relative)
}
if ((Test-Path -LiteralPath $destination) -and -not $Update) {
    throw 'The target skill already exists. Review local edits and pass -Update to replace the eight managed files.'
}
foreach ($file in $files) {
    if (-not (Test-Path -LiteralPath (Join-Path $source $file) -PathType Leaf)) {
        throw "Missing source file $file"
    }
    Test-SkillDestination (Join-Path $destination $file)
}

# Retire only unmodified files from the original release on an explicit update.
# Existing audit runs are private and stay in their original directory.
$retired = @{
    'references/historica.md' = 'e3e011681f29af60c38b67f47ccb2efc250e74afc18d7f484e0ec9190440cfd6'
    'scripts/auditoria.mjs'   = '18352cf7eb6b055724e7ac474dfcf1ae0e195311bb674d2e01fc635d210fc03f'
    'scripts/informes.mjs'    = '7ad1477ef6b66abb28bd6578f81b321e44384ae01b00a7dbd5e4412dc83023ae'
}
$obsolete = @()
if ($Update) {
    foreach ($file in $retired.Keys) {
        $path = Join-Path $destination $file
        Test-SkillDestination $path
        if (Test-Path -LiteralPath $path) {
            if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $retired[$file]) {
                throw "Preserve your custom file outside the skill directory before updating. Check $path"
            }
            $obsolete += $path
        }
    }
}

if ($PSCmdlet.ShouldProcess($destination, 'Install the OpenSpec drift audit skill')) {
    foreach ($file in $files) {
        $target = Join-Path $destination $file
        [void] [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target))
        [IO.File]::Copy((Join-Path $source $file), $target, $Update.IsPresent)
    }
    foreach ($path in $obsolete) {
        Remove-Item -LiteralPath $path
    }
    Write-Output "Installed $skill in $destination"
    Write-Output 'OpenSpec configuration and product specifications were left unchanged.'
}
