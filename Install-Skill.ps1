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
    'references/historica.md'
    'references/multitenant.md'
    'scripts/auditoria.mjs'
    'scripts/informes.mjs'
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
    throw 'The target skill already exists. Review local edits and pass -Update to replace the six managed files.'
}
foreach ($file in $files) {
    if (-not (Test-Path -LiteralPath (Join-Path $source $file) -PathType Leaf)) {
        throw "Missing source file $file"
    }
    Test-SkillDestination (Join-Path $destination $file)
}

if ($PSCmdlet.ShouldProcess($destination, 'Install the OpenSpec drift audit skill')) {
    foreach ($file in $files) {
        $target = Join-Path $destination $file
        [void] [IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($target))
        [IO.File]::Copy((Join-Path $source $file), $target, $Update.IsPresent)
    }
    Write-Output "Installed $skill in $destination"
    Write-Output 'OpenSpec configuration and product specifications were left unchanged.'
}
