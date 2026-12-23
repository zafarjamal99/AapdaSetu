# Azure live verification

Collected on 23 December 2026 UTC. Tests used the existing public Vercel URL and isolated synthetic records. Restart and redeploy verification ran after each operation completed. Authentication probes record the expected anonymous 401. Browser navigation/sign-out cancelled in-flight reads shown below. No page JavaScript exceptions were observed. Secrets, private account records and backup contents are excluded.

## Public registration and incident receipt

~~~text
2026-12-23T18:41:46.764Z https://aapdasetu-six.vercel.app root 200 title AapdaSetu · Response workspace
browser console error at /api/me
health 200 anonymous me 401
request failed GET /api/incidents
request failed GET /api/hospitals
request failed GET /api/hazards
synthetic incident receipt 1 HTTP 200
QA marker 23a50e90af6ab9994db7
verified synthetic incident 1 and citizen account 2
~~~

## After completed backend/container restart

~~~text
2026-12-23T18:44:15.543Z https://aapdasetu-six.vercel.app root 200 title AapdaSetu · Response workspace
browser console error at /api/me
health 200 anonymous me 401
request failed GET /api/incidents
request failed GET /api/hospitals
request failed GET /api/hazards
verified synthetic incident 1 and citizen account 2
~~~

## After completed backend redeployment

~~~text
2026-12-23T18:47:46.766Z https://aapdasetu-six.vercel.app root 200 title AapdaSetu · Response workspace
browser console error at /api/me
health 200 anonymous me 401
request failed GET /api/incidents
request failed GET /api/hospitals
request failed GET /api/hazards
verified synthetic incident 1 and citizen account 2
~~~

## After completed Azure VM restart

~~~text
2026-12-23T18:50:53.093Z https://aapdasetu-six.vercel.app root 200 title AapdaSetu · Response workspace
browser console error at /api/me
health 200 anonymous me 401
request failed GET /api/incidents
request failed GET /api/hospitals
request failed GET /api/hazards
verified synthetic incident 1 and citizen account 2
~~~

## Live integrations

~~~text
weather 200
{"source": "Open-Meteo \u00b7 weather model", "observed_at": "2026-12-23T18:30:00Z", "temperature_c": 17.7, "stale": false}
forecast_days 3 river_available True
routes 200
route_count 2 source OSRM � � OpenStreetMap contributors
distance_m 4207.9 duration_s 426.6 points 114
vision icon-192.png 200
{"model": "YOLOX Nano 0.1.1rc0 \u00b7 COCO \u00b7 ONNX CPU", "width": 192, "height": 192, "inference_ms": 23.93}
detections 0 labels []
vision dog.jpg 200
{"model": "YOLOX Nano 0.1.1rc0 \u00b7 COCO \u00b7 ONNX CPU", "width": 768, "height": 576, "inference_ms": 20.6}
detections 3 labels ['bicycle', 'car', 'dog']
attachment_upload 200
attachment_read 200 image/jpeg 6351
hospitals 200
hazards 200
vehicles 403
users 403
~~~

## Public staff workflow

~~~text
QA account citizen 2 actual_role citizen
QA account admin 3 actual_role admin
QA account hospital 4 actual_role hospital
QA account rescue 5 actual_role rescue
PASS public staff lifecycle, bed reservation/release, audit history and allocation {'staff_incident': 3, 'hospital': 1, 'vehicle': 1}
~~~

## Public map, offline replay and polling

~~~text
PASS public map tiles 15
PASS public offline replay receipt 2 and cross-session polling ms 29234
PASS public offline shell, uncached API and no JavaScript exceptions
~~~

## Post-reboot server audit

~~~text
Enable succeeded:
[stdout]
SSH effective settings
permitrootlogin without-password
pubkeyauthentication yes
passwordauthentication no
Application security and mounts
10001:10001 read_only=true restart=unless-stopped ports={"8000/tcp":[{"HostIp":"127.0.0.1","HostPort":"8000"}]}
database mode=600 uid=10001 gid=10001
Listening TCP ports
*:443
*:80
0.0.0.0:22
127.0.0.1:2019
127.0.0.1:39183
127.0.0.1:8000
127.0.0.53%lo:53
127.0.0.54:53
Local
[::]:22
Host and container state
               total        used        free      shared  buff/cache   available
Mem:             887         347          27           4         538         539
Swap:              0           0           0
CONTAINER ID   NAME            CPU %     MEM USAGE / LIMIT   MEM %     NET I/O           BLOCK I/O       PIDS
06c32a1bde1e   aapdasetu-api   0.58%     154.1MiB / 887MiB   17.37%    41.8kB / 30.1kB   121MB / 188kB   5
active
active
active
sqlite ok schema 3 journal wal
original synthetic receipt True
private synthetic attachment True

[stderr]
~~~

The online backup produced backup-20261223T184952994850588.sqlite3. Its separate private local restore passed integrity, schema 3, zero sessions and a matching original QA receipt. Public internal-only synthetic SOS receipt 4 forced critical, was resolved and contacted no emergency service. Initial direct Azure SQLite receipt lookup was 0.65 ms. Deployment image was 8519cb921afbbdbe043e45858aca88777fe2cdf9; redeploy launch to healthy was 2383 ms.

[Successful workflow](https://github.com/zafarjamal99/AapdaSetu/actions/runs/51405818681) passed 51 Python, 11 frontend and 17 browser cases, lint/type/build, dependency audit with one reviewed non-reachable Pillow exception, and Docker build/health.
