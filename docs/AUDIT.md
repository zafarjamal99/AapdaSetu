# Original feature authenticity audit

Source revision 834a147. Paths below refer to that revision, available through git show.

| Advertised capability | Code path and finding |
|---|---|
| Gateway and platform health | backend/main.py uses HTTPServer. backend/app/api/endpoints.py returns a constant latency, broker and PostGIS status. requirements.txt has no framework or database driver. src/app.js independently randomizes latency. |
| Identity and access | index.html and src/modals.js expose a demonstration dashboard. Neither the API switch nor api/index.py verifies a user or checks resource ownership. Wildcard CORS in vercel.json and server entry points. |
| GIS and reporting | src/components/gis-map.js renders mock arrays. src/services/location-service.js has genuine browser location support intermixed with demo coordinates and locally generated packet IDs. backend/app/services/mesh_engine.py uses volatile collections. No migrations or restart persistence. |
| Weather and flood | src/services/weather-ingress.js mutates synthetic readings. src/services/flood-prediction.js derives values from these inputs. backend/app/services/weather_engine.py generates random rainfall and wind. No verified IMD connection. |
| Dispatch, hospitals and fleet | src/components/routing-solver.js and backend/app/services/routing_engine.py use fixed units and assigned victims. Reported percentage improvements are formulas applied to fixed baselines. No road lookup, occupancy ledger, operator updates or assignments to actual reports. |
| Vision | src/components/ai-vision.js and backend/app/services/vision_engine.py present scripted feed results, invented coverage and metrics. No weights, upload decoding or inference. |
| SOS, mesh and offline | simulation/js/modals/sos.js advances via timers. src/components/mesh-network.js and simulation/js/views/mesh.js illustrate network activity. No confirmed relay, durable outbox, radio integration or PWA installation. |
| Language and mobile | src/services/i18n-service.js contains useful translated demo strings and simulation/index.html a phone mockup. They are coupled to retired claims. New workflows need translation review before multilingual release. |
| Verification and delivery | backend/test_backend.py checks six simulated outcomes including fixed counts and improvement targets. Retain intent through health, ingestion, collection, inference and dispatch tests. Remove the requirement for five fictional BLE nodes. serve.js, server.py and api/index.py offer inconsistent entry points. No CI or persistent deployment. |

There were no local changes at clone time. The original simulator and legacy entry points have been removed from the working release. Git history remains the reference for the old demonstrations.
