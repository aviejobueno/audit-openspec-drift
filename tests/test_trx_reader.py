"""Cross-platform smoke tests for the standalone TRX reader."""
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).resolve().parents[1] / '.github/skills/audit-openspec-drift/scripts/read_trx.py'
TARGET = r'C:\Work space\BookingTests.cs'

class TrxReaderTests(unittest.TestCase):
    def run_reader(self, data):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / 'result.trx'
            path.write_bytes(data)
            env = dict(os.environ, AUDIT_TRX=str(path), AUDIT_ASSERTION_FILE=TARGET)
            return subprocess.run([sys.executable, str(SCRIPT)], env=env, capture_output=True, text=True)

    def test_individual_results_and_setup_error(self):
        text = f'''<TestRun xmlns="http://microsoft.com/schemas/VisualStudio/TeamTest/2010">
<TestDefinitions><UnitTest id="1"><TestMethod className="App.BookingTests" name="Book" /></UnitTest>
<UnitTest id="2"><TestMethod className="App.BookingTests" name="Setup" /></UnitTest></TestDefinitions>
<Results><UnitTestResult testId="1" testName="App.BookingTests.Book" outcome="Failed"><Output><ErrorInfo>
<Message>Assert.True() Failure</Message><StackTrace>in {TARGET}:line 16</StackTrace></ErrorInfo></Output></UnitTestResult>
<UnitTestResult testId="2" testName="App.BookingTests.Setup" outcome="Failed"><Output><ErrorInfo>
<Message>InvalidOperationException: fixture missing</Message><StackTrace>in {TARGET}:line 20</StackTrace></ErrorInfo></Output></UnitTestResult></Results>
<ResultSummary outcome="Failed" /></TestRun>'''
        result = self.run_reader(text.encode())
        self.assertEqual(result.returncode, 0, result.stderr)
        rows = json.loads(result.stdout)
        self.assertEqual(rows[0]['failureLine'], 16)
        self.assertEqual(rows[1]['failureLine'], 0)
        self.assertNotIn('fixture missing', result.stdout)

    def test_rejects_doctype_and_non_utf8(self):
        for data in (b'<!DOCTYPE x [<!ENTITY z "bad">]><TestRun/>',
                     '<?xml version="1.0" encoding="UTF-16"?><!DOCTYPE x><TestRun/>'.encode('utf-16')):
            self.assertNotEqual(self.run_reader(data).returncode, 0)

if __name__ == '__main__':
    unittest.main()
