# Threat Model SIPFAS

## Assets
Aset penting:
- akun Citizen
- akun Admin
- akun Petugas
- akun Supervisor
- data laporan
- lokasi
- foto
- session
- audit log
- database
- object storage
- CI/CD secret

## Trust Boundaries
- browser ke application server
- application server ke database
- application server ke object storage
- application server ke map provider
- CI/CD ke production
- privileged user ke administrative function

## Threat Actors
- anonymous attacker
- malicious registered citizen
- compromised citizen account
- compromised officer account
- malicious insider
- automated bot
- supply-chain attacker

## T01 Credential Stuffing
Target:
login.

Mitigation:
- rate limit
- generic error
- MFA untuk privileged role
- monitoring login failure
- session revoke

## T02 IDOR
Target:
report milik user lain.

Mitigation:
- server ownership policy
- resource scope checks
- negative tests

## T03 SQL Injection
Target:
search/filter/report IDs.

Mitigation:
- parameterized ORM/query
- allow-list sort/filter
- no raw concatenated SQL

## T04 XSS
Target:
description, notes, comments.

Mitigation:
- escaped text
- no raw HTML
- CSP
- sanitize jika rich text benar-benar diperlukan

## T05 Malicious Upload
Target:
photo endpoint.

Mitigation:
- extension allow-list
- MIME
- magic bytes
- image decode/re-encode
- private storage
- size/count limit
- no SVG

## T06 CSRF
Target:
state-changing cookie-authenticated endpoint.

Mitigation:
- SameSite
- CSRF token/framework protection
- origin validation

## T07 Privilege Escalation
Target:
Admin/Supervisor actions.

Mitigation:
- role dari server session
- scope policy
- no client role trust
- audit

## T08 Backdoor
Target:
hidden route/master password.

Mitigation:
- prohibition in AGENTS/security doc
- code review
- branch protection
- secret scan
- no debug endpoint production

## T09 Session Theft
Mitigation:
- TLS
- Secure HttpOnly cookie
- expiry
- session rotation
- revoke

## T10 Data Scraping
Mitigation:
- authorization
- pagination
- rate limit
- no public PII

## T11 Export Abuse
Mitigation:
- privileged role
- minimal fields
- audit export
- result limit

## T12 SLA Manipulation
Mitigation:
- restricted override
- required reason
- old/new audit

## T13 Assignment Manipulation
Mitigation:
- scope check
- active officer validation
- transaction
- audit

## T14 Object Storage Exposure
Mitigation:
- private bucket
- signed URL
- no permanent public URL

## T15 Log Leakage
Mitigation:
- redaction
- no token/password/secret

## T16 Supply Chain
Mitigation:
- lockfile
- minimal dependencies
- vulnerability scan
- review package changes

## Highest Risk
Prioritas review:
1. authorization
2. file upload
3. privileged account
4. export
5. object storage
6. session
7. deadline/assignment override

## Security Acceptance
Sebelum production:
- IDOR test lulus
- role escalation test lulus
- upload test lulus
- session review
- storage ACL review
- log redaction review
- admin account review
- no unresolved critical vulnerability
