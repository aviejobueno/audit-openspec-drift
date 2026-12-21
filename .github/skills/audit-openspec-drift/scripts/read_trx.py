"""Read VSTest TRX results without exposing test output in the audit receipt."""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

path = os.environ['AUDIT_TRX']
target = os.environ['AUDIT_ASSERTION_FILE']
with open(path, 'rb') as stream:
    raw = stream.read(32 * 1024 * 1024 + 1)
if len(raw) > 32 * 1024 * 1024:
    raise ValueError('Invalid TRX document')
# Accept only UTF-8 so DTD and entity declarations cannot hide behind an
# alternate encoding. VSTest emits UTF-8, and the parser must remain offline.
text = raw.decode('utf-8-sig', errors='strict')
if re.search(r'<!\s*(DOCTYPE|ENTITY)', text, re.I):
    raise ValueError('Invalid TRX document')
root = ET.fromstring(text)
def local(tag):
    return tag.rsplit('}', 1)[-1]
def children(node, name):
    return [child for child in node.iter() if local(child.tag) == name]
summary = children(root, 'ResultSummary')
if len(summary) != 1 or summary[0].get('outcome') not in ('Completed', 'Passed', 'Failed'):
    raise ValueError('The test run did not complete')
name = target.replace('\\', '/').rsplit('/', 1)[-1].rsplit('.', 1)[0]
methods = {}
for test in children(root, 'UnitTest'):
    entries = children(test, 'TestMethod')
    if len(entries) == 1 and entries[0].get('className', '').split('.')[-1] == name:
        methods[test.get('id')] = entries[0].get('name')
rows = []
for result in children(root, 'UnitTestResult'):
    message = next((node.text or '' for node in children(result, 'Message')), '')
    stack = next((node.text or '' for node in children(result, 'StackTrace')), '')
    line = 0
    assertion = re.match(r'^\s*(?:Assert\.\w+|Xunit\.Sdk\.(?:Equal|True|False|Contains|NotNull)Exception|NUnit\.Framework\.AssertionException|Microsoft\.VisualStudio\.TestTools\.UnitTesting\.AssertFailedException)', message, re.I)
    location = re.search(re.escape(target) + r':line (\d+)', stack, re.I)
    if assertion and location:
        line = int(location.group(1))
    rows.append({'test': result.get('testName'), 'method': methods.get(result.get('testId')), 'status': result.get('outcome', '').lower(), 'failureLine': line})
json.dump(rows, sys.stdout, ensure_ascii=True)
