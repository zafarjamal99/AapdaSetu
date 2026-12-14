# External requirements and unsupported capabilities

- No authorized production host, DNS name, TLS edge, verified organization accounts or operator roster was supplied. The local checkout and containers are the delivery targets. Nothing was published to GitHub or an external environment.
- Production requires approved weather, hydrology, routing and map usage arrangements. Public demo connectivity was intermittent during verification. The service does not invent a substitute on failure. See [provider limits](PROVIDERS.md) and [verification](VERIFICATION.md).
- No enrolled BLE hardware, native relay gateway or verified emergency dispatch connection was available. The implemented offline transport is an on-device outbox synchronized through HTTPS when connected. See [radio feasibility](OFFLINE.md).
- No authorized camera, satellite pipeline or calibrated disaster-specific model was supplied. Manual still-image inference is available. Local river gauges, validated warnings, trained operators, drills and emergency-service agreements remain operational prerequisites.
- The GitHub Actions configuration was exercised through equivalent local commands. No externally hosted CI run was triggered. Keyboard and automated accessibility checks used Chromium. Physical phone, GPS, background relay, screen-reader and field validation remain outstanding.
