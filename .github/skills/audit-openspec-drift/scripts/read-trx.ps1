#requires -Version 7.0
# Parse only the fresh local VSTest report. Do not copy console output or exceptions into evidence.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$settings = [System.Xml.XmlReaderSettings]::new()
$settings.DtdProcessing = [System.Xml.DtdProcessing]::Prohibit
$settings.XmlResolver = $null
$settings.MaxCharactersInDocument = 33554432
$xml = [System.Xml.XmlDocument]::new()
$xml.XmlResolver = $null
$reader = [System.Xml.XmlReader]::Create($env:AUDIT_TRX, $settings)
try { $xml.Load($reader) } finally { $reader.Dispose() }
$summary = $xml.SelectSingleNode("/*[local-name()='TestRun']/*[local-name()='ResultSummary']")
if (!$summary -or $summary.GetAttribute('outcome') -notin @('Completed', 'Passed', 'Failed')) {
    throw 'The test run did not complete.'
}
$methods = @{}
$assertionName = [IO.Path]::GetFileNameWithoutExtension($env:AUDIT_ASSERTION_FILE.Replace('\', '/'))
foreach ($test in $xml.SelectNodes("//*[local-name()='UnitTest']")) {
    $method = $test.SelectSingleNode("./*[local-name()='TestMethod']")
    if ($method -and $method.GetAttribute('className').Split('.')[-1] -ceq $assertionName) {
        $methods[$test.GetAttribute('id')] = $method.GetAttribute('name')
    }
}
$rows = @(
    foreach ($result in $xml.SelectNodes("//*[local-name()='UnitTestResult']")) {
        $message = $result.SelectSingleNode(".//*[local-name()='ErrorInfo']/*[local-name()='Message']").InnerText
        $stack = $result.SelectSingleNode(".//*[local-name()='ErrorInfo']/*[local-name()='StackTrace']").InnerText
        $line = 0
        if ($message -match '^\s*(?:Assert\.\w+|Xunit\.Sdk\.(?:Equal|True|False|Contains|NotNull)Exception|NUnit\.Framework\.AssertionException|Microsoft\.VisualStudio\.TestTools\.UnitTesting\.AssertFailedException)' -and
            $stack -match ([regex]::Escape($env:AUDIT_ASSERTION_FILE) + ':line (\d+)')) {
            $line = [int]$Matches[1]
        }
        [PSCustomObject]@{
            test = $result.GetAttribute('testName')
            method = $methods[$result.GetAttribute('testId')]
            status = $result.GetAttribute('outcome').ToLowerInvariant()
            failureLine = $line
        }
    }
)
ConvertTo-Json -InputObject $rows -Compress -Depth 3
