# Runtime architecture

The browser connects to a single ASGI origin. The server owns identity, validation, role checks, audit events and persistence. The UI uses Leaflet for map input and presentation. Weather, route and flood lookups run server-side. Image inference runs on the host CPU. No public database connection or browser-side API credentials are needed.

The on-device queue holds pending incident submissions and optional photos by account. Successful HTTP receipt and staff acknowledgement are separate events. A build-time shell manifest lists static application assets only. Operational responses never enter the shell cache.

See API.md and INTELLIGENCE_API.md for wire contracts, DECISIONS.md for deployment assumptions and AUDIT.md for replaced code.
