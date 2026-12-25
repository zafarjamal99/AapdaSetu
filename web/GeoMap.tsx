import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Maximize, MapPin, RefreshCw } from "lucide-react";
import { coords, type Point } from "./api";

export type Marker = Point & {
  label: string;
  kind?: string;
  radius?: number;
  select?: () => void;
};
export type GeoProps = {
  points: Marker[];
  pick?: (point: Point) => void;
  focus?: Point;
  routes?: Point[][];
  selected?: number;
  blocked?: boolean;
  focusZoom?: number;
};
const pair = ({ lat, lng }: Point): L.LatLngTuple => [lat, lng];

export default function GeoMap({
  points,
  pick,
  focus,
  routes,
  selected = 0,
  blocked,
  focusZoom = 14,
}: GeoProps) {
  const element = useRef<HTMLDivElement>(null);
  const instance = useRef<L.Map | null>(null);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);
  const pickRef = useRef(pick);
  const frame = useRef(false);
  const prevRoutes = useRef<Point[] | undefined>(undefined);
  useEffect(() => {
    pickRef.current = pick;
  }, [pick]);
  function fit(map: L.Map) {
    const locations = [
      ...points.map(pair),
      ...(routes ?? []).flatMap((line) => line.map(pair)),
    ];
    if (!locations.length) return;
    map.fitBounds(locations, {
      padding: [38, 38],
      maxZoom: focusZoom,
      animate: false,
    });
  }
  useEffect(() => {
    const map = L.map(element.current!, {
      zoomControl: false,
      worldCopyJump: true,
      minZoom: 2,
      attributionControl: false,
    }).setView([20.2961, 85.8245], 12);
    L.control.attribution({ prefix: false }).addTo(map);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    instance.current = map;
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      maxZoom: 19,
    })
      .on("tileerror", () => setFailed(true))
      .addTo(map);
    map.on("click", ({ latlng }) => {
      const { lat, lng } = latlng.wrap();
      if (Math.abs(lat) <= 90)
        pickRef.current?.({ lat: +lat.toFixed(6), lng: +lng.toFixed(6) });
    });
    const resize = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resize.observe(element.current!);
    return () => {
      resize.disconnect();
      map.remove();
      instance.current = null;
      frame.current = false;
    };
  }, [retry]);
  useEffect(() => {
    const map = instance.current!;
    const group = L.layerGroup().addTo(map);
    if (routes) {
      routes.forEach((line, i) => {
        if (i !== selected)
          L.polyline(line.map(pair), {
            weight: 4,
            color: "#586583",
            opacity: 0.54,
          }).addTo(group);
      });
      if (routes[selected])
        L.polyline(routes[selected].map(pair), {
          weight: 6,
          color: blocked ? "#bd2f41" : "#006a88",
          opacity: 0.96,
          dashArray: blocked ? "8 9" : undefined,
        }).addTo(group);
    }
    points.forEach(({ lat, lng, kind = "point", label, radius, select }) => {
      if (radius)
        L.circle([lat, lng], {
          radius,
          color: "#ad3829",
          fillOpacity: 0.16,
          weight: 1,
        }).addTo(group);
      const dot = L.divIcon({
        className: "map-dot " + kind,
        iconSize: [22, 22],
        iconAnchor: [11, 11],
      });
      const marker = L.marker([lat, lng], {
        icon: dot,
        title: label,
        // Higher urgency must stay visible even when multiple reports share a point.
        zIndexOffset:
          Math.max(0, ["low", "medium", "high", "critical"].indexOf(kind)) *
          10000,
        keyboard: !!select,
      }).addTo(group);
      const tooltip = document.createElement("span");
      tooltip.textContent = label;
      marker.bindTooltip(tooltip);
      if (select) {
        marker.getElement()?.setAttribute("aria-label", label);
        marker.on("click", select);
        marker.on("keydown", (e) => {
          if (e.originalEvent.key === "Enter") {
            e.originalEvent.preventDefault();
            select();
          }
        });
      }
    });
    if (
      points.length &&
      (!frame.current || prevRoutes.current !== routes?.[selected])
    ) {
      fit(map);
      frame.current = true;
    }
    prevRoutes.current = routes?.[selected];
    return () => {
      group.remove();
    };
    // fit is only used with the current points and routes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [points, routes, selected, blocked, retry]);
  useEffect(() => {
    if (focus)
      instance.current?.setView(pair(focus), focusZoom, { animate: false });
  }, [focus, retry, focusZoom]);
  return (
    <div className={"map-frame" + (pick ? " pick" : "")}>
      <div
        ref={element}
        className="map"
        role="region"
        aria-label="Location map"
      />
      {pick && (
        <span className="map-help">
          <MapPin size={15} /> Select a point on the map
        </span>
      )}
      {!!points.length && (
        <button
          type="button"
          className="icon fit"
          aria-label="Fit map to markers"
          title="Fit map to markers"
          onClick={() => fit(instance.current!)}
        >
          <Maximize />
        </button>
      )}
      {failed && (
        <button
          className="map-error"
          type="button"
          onClick={() => {
            setRetry((i) => i + 1);
            setFailed(false);
          }}
        >
          <RefreshCw />
          Map tiles unavailable · Retry
        </button>
      )}
      {focus && (
        <span className="sr-only">Map centered on {coords(focus)}</span>
      )}
    </div>
  );
}
