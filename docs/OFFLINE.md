# Offline behavior and radio feasibility

Install the production build from HTTPS or loopback, wait for the initial connection to complete and sign in once. The [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers) stores a versioned allowlist of public assets. Reopen after closing old tabs to adopt a new build. No API, photo response or third-party tile goes into that cache. [OpenStreetMap policy](https://operations.osmfoundation.org/policies/tiles/) prohibits bulk downloads and offline prefetching from the public tile service.

A disconnected reload can use the last signed-in identity for local reporting only. Pending text, coordinates and optional original image are stored in IndexedDB on this browser profile. Local storage is not an encrypted vault. Use a private device with a screen lock. Signing out forgets the display identity but retains unsent reports for the original account. Wiping site data, storage pressure, private mode or losing the device can destroy unsent data. Confirm synchronization before clearing storage. Manual coordinates remain useful when the base map fails. Geolocation needs device permission and a secure context.

Automatic retry requires the application open and a valid session for the original account. A UUID remains stable across retries, even after a response is lost. The report is accepted separately from its photo. A rejected upload does not revoke a received report. A server receipt is evidence of database acceptance only. Staff acknowledgement is a separate workflow. No background radio, public emergency line or third-party responder is notified.

## BLE investigation

[Web Bluetooth](https://developer.chrome.com/docs/capabilities/bluetooth) exposes permission-mediated access to nearby GATT peripherals. It does not give this cross-browser PWA a reliable way to advertise, act as a relay and keep forwarding while suspended. There are no mesh metrics or delivery claims in the product.

A separate Android client would need device-specific support for advertising and scanning, user-granted permissions, an authenticated pairing and revocation design, relay consent, message expiry and deduplication, protected storage, bounded retransmission, and an acknowledgement signed by the actual destination. Follow [Android background BLE guidance](https://developer.android.com/develop/connectivity/bluetooth/ble/background) for lifecycle restrictions. Test multiple physical devices, intermittent radios, background suspension, battery drain, denial and delayed gateway receipt before integrating. Neither those devices nor an enrolled gateway were present for acceptance.

## Storage restrictions

If IndexedDB refuses a write while online, the client attempts delivery and retains any unconfirmed request in the open tab with the same UUID. It explicitly warns when recovery is limited to memory. Closing or reloading the tab loses those items. If storage is unavailable and the browser is already offline, submission fails visibly and leaves the form open. A reconnect drains reports before attachments. A slow image upload does not hold the lock for another report.
