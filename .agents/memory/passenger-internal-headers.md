---
name: Passenger internal headers
description: Interpret Passenger transport headers and interrupted administrative saves without unsupported security or persistence claims.
---

Passenger documents `!~` headers as internal transport metadata. `!~Passenger-Envvars` carries Apache per-request environment variables; its presence alone is not evidence of a hosting misconfiguration or secret exposure. Never log its values.

**Why:** An application-generated warning asserted a leak on every normal Passenger request, misleading the investigation of browser “Failed to fetch” errors despite successful backend responses.

**How to apply:** Consult Passenger's official secure-header and Apache per-request environment documentation before diagnosing these headers. Keep unused internal metadata out of application handlers, but require actual evidence before alleging a leak.

An interrupted response to an administrative write has an uncertain outcome. Do not automatically resend it or claim a confirmed failure. Only report a recovered success after reading back all submitted values; a changed video URL alone does not identify which administrator's upload succeeded.

**Why:** The Plesk logs showed successful settings and video responses while the browser reported a network failure.

**How to apply:** Distinguish server persistence from receipt of the response. Reconcile using fresh authenticated reads, keep drafts if verification fails, and leave network delivery unverified until the actual public site can be checked.
