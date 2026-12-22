import { useState } from "react";

export type Role = "citizen" | "admin" | "hospital" | "rescue";
export type User = { id: number; email: string; role: Role };
export type Point = { lat: number; lng: number };
export type Incident = Point & {
  id: number;
  title: string;
  description: string;
  category: string;
  severity: "low" | "medium" | "high" | "critical";
  people: number;
  sos: boolean;
  needs_beds: boolean;
  reporter_id: number;
  status: string;
  vehicle_id: number | null;
  hospital_id: number | null;
  has_image: boolean;
  created_at: string;
  updated_at: string;
};
export type Hospital = Point & {
  id: number;
  name: string;
  total_beds: number;
  available_beds: number;
  resources: string;
  verified: boolean;
  operator_id: number;
  reserved_beds: number;
  updated_at: string;
  beds_updated_at: string;
  distance_km?: number;
};
export type Vehicle = {
  id: number;
  name: string;
  capacity: number;
  status: string;
  lat: number | null;
  lng: number | null;
  operator_id: number;
  location_at: string | null;
  updated_at: string;
};
export type Allocation = {
  incident_id: number;
  vehicle_id: number | null;
  hospital_id: number | null;
  distance_km: number | null;
  reason: string;
};
export type Entry = {
  id: number;
  actor_id: number | null;
  entity: string;
  entity_id: number;
  action: string;
  created_at: string;
  changes: Record<string, unknown>;
};
export type Hazard = Point & {
  id: number;
  kind: "hazard" | "closure";
  description: string;
  radius_m: number;
  created_at: string;
};
export type Snapshot = {
  incidents: Incident[];
  vehicles: Vehicle[];
  hospitals: Hospital[];
  users: User[];
  hazards: Hazard[];
};
export type Context = Snapshot & {
  user: User;
  refresh: () => void;
  tell: (message: string) => void;
  openRoutes: (end: Point, start?: Point) => void;
};
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export async function api<T>(
  path: string,
  method = "GET",
  data?: unknown,
  accountId?: number,
  signal?: AbortSignal,
): Promise<T> {
  const headers: Record<string, string> = { "X-Aapda-Request": "1" };
  if (accountId !== undefined) headers["X-Account-Id"] = String(accountId);
  const multipart = data instanceof FormData;
  if (data !== undefined && !multipart)
    headers["Content-Type"] = "application/json";
  const response = await fetch("/api" + path, {
    method,
    headers,
    credentials: "same-origin",
    cache: "no-store",
    body: multipart ? data : JSON.stringify(data),
    signal:
      signal ??
      AbortSignal.timeout(
        method === "GET" && !path.startsWith("/weather") ? 15000 : 60000,
      ),
  });
  if (!response.ok) {
    if (
      response.status === 401 &&
      !["/me", "/login", "/register"].includes(path)
    )
      window.dispatchEvent(new Event("sessionexpired"));
    const error = await response.json().catch(() => null);
    throw new ApiError(
      typeof error?.detail === "string"
        ? error.detail
        : response.status === 429
          ? "Too many requests. Wait a minute before retrying."
          : "Request failed (" + response.status + "). Try again.",
      response.status,
    );
  }
  return response.json();
}

export const problem = (e: unknown) =>
  e instanceof TypeError
    ? "Connection failed. Check your network and try again."
    : e instanceof Error
      ? e.message
      : "Something went wrong. Please try again.";

export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  return { run, busy, error, setError };
}
export function coords(p: Point) {
  return p.lat.toFixed(5) + ", " + p.lng.toFixed(5);
}
export function stamp(s: string) {
  return new Date(s).toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
export const words = (s: string) =>
  s.replace(/[_.]/g, " ").replace(/^./, (c) => c.toUpperCase());
export const roles: Record<Role, string> = {
  admin: "Administrator",
  hospital: "Hospital operator",
  rescue: "Rescue operator",
  citizen: "Citizen",
};
export const canDispatch = ({ role }: User) =>
  role === "admin" || role === "rescue";
export const isActive = (i: Incident) =>
  !["withdrawn", "resolved", "cancelled"].includes(i.status);
export const beds = (h: Hospital) => h.available_beds - h.reserved_beds;
export const stale = (s: string, minutes: number) =>
  Date.now() - Date.parse(s) > minutes * 60_000;

export function locate(): Promise<Point> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation)
      return reject(new Error("Location is unavailable on this device."));
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          lat: +p.coords.latitude.toFixed(6),
          lng: +p.coords.longitude.toFixed(6),
        }),
      (e) =>
        reject(
          new Error(
            e.code === 1
              ? "Location permission denied. Allow access in browser settings to retry."
              : "Could not locate you. Check location services and retry.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}
