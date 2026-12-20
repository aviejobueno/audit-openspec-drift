# Tenant isolation

Use applicable checks as hypotheses against the contract and accepted decisions. Flag missing obligations for review. A documentation gap does not remove an observed risk.

## Preparation

Identify how the business tenant is resolved, which roles are authorized and how resources are partitioned. Distinguish the identity directory, browser-provided values and the business tenant. Account for legitimate exceptions such as support, delegation and multiple memberships.

Use two synthetic tenants A and B with distinguishable records. Reuse local identifiers only when the domain permits it. With global identifiers, use different records and verify ownership. Include an authorized operation, a denied operation and a context switch where relevant. Check responses and side effects. Keep real customer data out of tests and reports.

| Layer | Evidence to examine |
| --- | --- |
| Client | A user with membership in A and B switches to B while a request for A is pending. After the late response, confirm that views, state, counters and downloads still belong to B. Control response order in a test backend or verify cancellation. Check sign-out when state persists locally. |
| API | Check an authorized operation in A. In local integration tests, confirm that an out-of-scope operation is denied and leaves B unchanged. Verify the agreed response and side effects. Require a specific HTTP status only when the contract defines it. Check server authorization independently of client guards. |
| Data and cache | Check details, lists, search, totals and writes. Repeat with cold and warm caches in both orders. Distinguish tests using doubles from checks of actual provider policies in a test environment. |
| Background work | Check tenant context for interleaved jobs and retries in the same process. Verify where results are written and who can retrieve them. |
| Infrastructure | Compare the agreed shared or dedicated resource model with declared infrastructure, identities, permissions and partitions. Use only authorized evidence for effective configuration. Identify the environment and revision. A template alone cannot establish what was deployed. |

## Decisions

- When evidence shows unauthorized data or effects across tenants, prioritize the internal containment process and a regression check. Withhold exposed content. Investigate credible indications even when a written rule is missing.
- Report client-side exposure separately if the evidence only establishes a display issue. Explain any limits on conclusions about server behavior.
- For simulated identities, explain which parts are replaced. Limit claims to the tested environment if the provider or target environment is unavailable.
- Identify the assertion that would fail on a regression. Keep the same cache or process context across repetitions when it is the subject of the check.
