# Rate Limiter — Bounded Memory Note

The frontend submission guard remains process-local and is not a distributed security boundary. It now has a configurable maximum number of tracked client keys (10,000 in the application configuration).

When the key map reaches capacity, the limiter removes expired entries. If it remains full, it rejects requests from previously unseen keys with a generic HTTP 503 response rather than evicting active clients and allowing them to reset their rate-limit history. Existing tracked clients continue to be evaluated against their current window.

This bounds the number of client-key entries, but it does not make the limiter suitable for multi-replica deployment. The limit is per process, resets on restart, and depends on the correctness of the trusted client IP configuration. Before public or multi-instance deployment, use an appropriately configured gateway or an approved shared rate-limit store, and test proxy-header spoofing.

The capacity is an operational safeguard, not a user identity control. Tune it against expected legitimate concurrency and monitor 503 responses. No database, Redis, paid service, proxy trust setting, or deployment configuration is added by this change.
