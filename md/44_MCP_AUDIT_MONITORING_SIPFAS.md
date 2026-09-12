# MCP Audit and Monitoring SIPFAS

## 1. Tujuan

Semua penggunaan MCP harus dapat ditelusuri tanpa menyimpan prompt atau data pribadi secara berlebihan.

## 2. MCP Audit Event

Field minimum:

- event_id
- timestamp
- request_id
- actor_id
- actor_role
- client_id
- tool_name
- resource_type
- resource_id
- action_class
- authorization_result
- confirmation_required
- confirmation_result
- execution_result
- duration_ms
- error_code
- source_ip_hash optional
- user_agent/client_version optional

## 3. Do Not Log

Jangan log raw:

- access token
- refresh token
- password
- auth header
- session cookie
- secret
- entire citizen prompt
- photo binary
- citizen phone/email jika tidak diperlukan

## 4. Prompt Logging

Default:
jangan simpan full prompt.

Jika debugging membutuhkan sample:

- staging only
- synthetic data
- redaction
- limited retention

Production prompt capture harus melalui kebijakan privasi khusus.

## 5. Tool Input Audit

Untuk privileged tool, log safe summary.

Contoh:

```json
{
  "tool": "change_priority",
  "reportId": "LP-2026-000125",
  "oldPriority": "MEDIUM",
  "newPriority": "HIGH"
}
```

Jangan log unnecessary free-text jika mengandung PII.

## 6. Tool Output Audit

Tidak perlu menyimpan full output.

Simpan:

- result count
- result type
- success/failure
- hash/reference jika butuh integrity

## 7. Privileged Events

Alert-sensitive:

- approve_work_result
- reject_work_result
- reopen_report
- reassign_officer
- override_deadline
- export
- repeated authorization denied
- unusual bulk read

## 8. Detection Rules

### Rule MCP-DET-001
Satu Citizen mencoba privileged tools berulang.

Action:
security alert.

### Rule MCP-DET-002
Satu client menghasilkan banyak 403.

Action:
rate limit dan review.

### Rule MCP-DET-003
Export dipanggil berulang dalam waktu singkat.

Action:
alert.

### Rule MCP-DET-004
Satu account membaca jumlah report jauh di atas baseline.

Action:
review potential scraping.

### Rule MCP-DET-005
Write tools dipanggil di luar jam operasional secara tidak biasa.

Action:
optional risk-based alert.

### Rule MCP-DET-006
Token audience/issuer invalid berulang.

Action:
block/review client.

## 9. Metrics

Monitor:

- tool calls per minute
- calls by tool
- errors by tool
- denied calls
- confirmation rejection rate
- average latency
- timeouts
- rate limit hits
- read/write ratio
- calls per MCP client

## 10. Dashboard

Security dashboard MCP:

- active clients
- privileged tool usage
- denied calls
- suspicious events
- top called tools
- failed authorization
- rate limit
- recent sensitive mutations

## 11. Audit Correlation

MCP audit harus dapat dikorelasikan dengan SIPFAS audit menggunakan:

- request_id
- actor_id
- resource_id

Satu mutation MCP menghasilkan:

1. MCP audit
2. domain audit
3. report timeline jika relevan

## 12. Incident Investigation

Jika unauthorized action dicurigai:

1. disable affected write tool
2. revoke client/token
3. preserve MCP logs
4. correlate domain audit
5. identify affected reports
6. inspect authorization decision
7. rotate secret jika credential issue
8. patch
9. regression test
10. restore tool only after approval

## 13. Retention

Retention harus dibedakan:

- operational MCP logs
- security events
- privileged audit

Privileged audit dapat disimpan lebih lama sesuai kebijakan organisasi.

## 14. Integrity

Audit log normal user tidak boleh editable.

Untuk production serius:

- append-only storage
- restricted DB role
- centralized log sink
- tamper detection jika tersedia

## 15. Availability Monitoring

Monitor:

- MCP endpoint health
- authorization discovery
- token validation failure
- downstream service latency
- MCP SDK/runtime errors
- tool registry load failure

## 16. Kill Switch Monitoring

Catat setiap:

- MCP global disable
- tool disable
- client revoke
- write mode disable

Event tersebut harus dianggap privileged configuration change.

## 17. Release Monitoring

Setelah release MCP:

Pantau 24 jam pertama secara lebih ketat untuk:

- 5xx
- authorization error spike
- client incompatibility
- tool argument validation
- unexpected write volume

## 18. Audit Review

Review berkala:

- privileged tool calls
- denied actions
- stale clients
- unused scopes
- high-volume users
- unexpected tool chaining
