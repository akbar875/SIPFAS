# MCP Permission Policy SIPFAS

## 1. Tujuan

Dokumen ini menetapkan permission MCP berdasarkan role, scope, resource, dan state.

Permission tidak boleh hanya berbasis tool name.

## 2. Permission Formula

A tool call boleh berjalan jika:

```text
Authenticated
AND Client Allowed
AND Token Valid
AND Scope Allows Tool
AND Role Allows Action
AND Resource Policy Allows Resource
AND State Allows Transition
AND Confirmation Completed if Required
```

Jika satu kondisi gagal:
deny.

## 3. Role Matrix

| MCP Tool | Citizen | Admin | Officer | Supervisor |
|---|---|---|---|---|
| get_report | Own | Scope | Assigned | Scope |
| list_reports | Own | Scope | Assigned | Scope |
| get_report_timeline | Own | Scope | Assigned | Scope |
| get_overdue_reports | No | Yes | No | Yes |
| get_officer_tasks | No | No | Own | Scope |
| get_report_statistics | No | Yes | No | Yes |
| create_follow_up | Own | No | No | No |
| confirm_report_resolution | Own | No | No | No |
| verify_report | No | Yes | No | Optional policy |
| reject_report | No | Yes | No | Optional policy |
| assign_officer | No | Yes | No | Yes escalation |
| change_priority | No | Yes | No | Yes |
| start_inspection | No | No | Assigned | No |
| start_work | No | No | Assigned | No |
| submit_work_result | No | No | Assigned | No |
| approve_work_result | No | No | No | Yes |
| reject_work_result | No | No | No | Yes |
| reopen_report | No | No | No | Yes |
| override_deadline | No | No | No | Yes |
| export_report_summary | No | Yes | No | Yes |

## 4. Citizen Scope

Citizen:

- own report only
- own follow-up only
- own confirmation only
- own rating if exposed later

Citizens cannot ask MCP:

`Show every report from Kecamatan X including reporter names`

Even if language model generates call.

## 5. Admin Scope

Admin scope may be:

- CENTRAL
- DEPARTMENT
- DIVISION

Example:

Admin PUPR cannot access DLH internal reports unless central permission allows.

## 6. Officer Scope

Officer must satisfy active assignment.

If assignment ended:
write denied.

Past task may remain read-only according policy.

## 7. Supervisor Scope

Supervisor has oversight within configured department/region.

No implicit global access.

## 8. Token Scopes

Suggested:

- `sipfas.reports.read`
- `sipfas.reports.manage`
- `sipfas.assignments.read`
- `sipfas.assignments.manage`
- `sipfas.work.write`
- `sipfas.verification.write`
- `sipfas.analytics.read`
- `sipfas.export.write`

## 9. Scope + Role Example

Token has:
`sipfas.verification.write`

User role:
CITIZEN

Result:
Denied.

Scope alone never grants role privilege.

## 10. Resource Authorization

For `get_report(reportId)`:

1. load report metadata
2. resolve actor role
3. apply policy
4. only then load/serialize sensitive relations if needed

Avoid loading excessive PII before authorization if possible.

## 11. Tool Discovery

If MCP implementation supports filtered tool discovery, expose only tools actor may use.

But server must still check authorization on call.

Hidden tool is not a security boundary.

## 12. Confirmation Policy

Required confirmation for:

- reject
- assignment/reassignment
- approve/reject result
- deadline override
- reopen
- export with sensitive scope

## 13. Delegation

Do not allow arbitrary delegation.

If acting-on-behalf is needed:

- explicit feature
- approved role
- visible target identity
- audit actor + subject
- expiry

## 14. Emergency Access

Avoid "break glass" for project MVP.

If government deployment requires it:

- dedicated process
- MFA
- reason
- limited duration
- alert
- audit
- post-review

Never use master password.

## 15. Deny Events

Log:

- wrong role
- wrong scope
- cross-resource access
- expired assignment
- invalid transition
- missing confirmation
- invalid token audience

Repeated deny can trigger security alert.

## 16. Permission Test Matrix

For every tool:

- allowed role success
- every disallowed role denied
- correct role wrong resource denied
- correct role wrong state denied
- scope mismatch denied
- missing confirmation denied
