#requires -Version 7.0
[CmdletBinding(SupportsShouldProcess)]
param(
    [Parameter(Mandatory)]
    [ValidateNotNullOrEmpty()]
    [string] $ProjectPath,
    [Parameter(Mandatory)]
    [ValidatePattern('^v[0-9]+\.[0-9]+\.[0-9]+$')]
    [string] $Release,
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
$version = [regex]::Match([IO.File]::ReadAllText((Join-Path $source 'SKILL.md')), '(?m)^  version: "(\d+\.\d+\.\d+)"\s*$').Groups[1].Value
if (!$version) { throw 'Missing semantic release version in SKILL.md metadata.' }
if ($Release -cne "v$version") {
    throw "Release mismatch. Requested $Release but the source contains v$version. Select the matching tag or release archive."
}
if ($source -eq $destination) {
    throw 'This checkout already contains the skill. Select the target application repository.'
}
$files = @(
    'SKILL.md'
    'references/historical.md'
    'references/multitenant.md'
    'scripts/audit.mjs'
    'scripts/baseline.mjs'
    'scripts/behavior.mjs'
    'scripts/read_trx.py'
    'scripts/reports.mjs'
    'scripts/plan.mjs'
)

# A Git checkout must match the requested release tag exactly.
# Release archives have no .git entry and use the metadata check above.
if (Test-Path -LiteralPath (Join-Path $PSScriptRoot '.git')) {
    $tagCommit = & git -C $PSScriptRoot rev-parse --verify "refs/tags/${Release}^{commit}" 2>$null
    if ($LASTEXITCODE -ne 0) { throw "Missing release tag $Release in the source checkout." }
    $headCommit = & git -C $PSScriptRoot rev-parse HEAD
    if ($LASTEXITCODE -ne 0 -or $headCommit -cne $tagCommit) {
        throw "The source checkout must be at release tag $Release."
    }
    $managedPaths = @($files | ForEach-Object { ".github/skills/$skill/$_" })
    $changes = & git -C $PSScriptRoot status --porcelain -- 'Install-Skill.ps1' @managedPaths
    if ($LASTEXITCODE -ne 0 -or $changes) {
        throw 'The source release has modified managed files. Use a clean release checkout.'
    }
}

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
    throw 'The target skill already exists. Review local edits and pass -Update to replace the managed files.'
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
    Write-Output "Installed $skill v$version in $destination"
    Write-Output 'OpenSpec configuration and product specifications were left unchanged.'
}
