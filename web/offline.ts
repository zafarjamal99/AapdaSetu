import { useCallback, useEffect, useState } from "react";
import { api, ApiError, problem, type Incident, type User } from "./api";

type Pending = {
  key: string;
  owner: number;
  email: string;
  data: Record<string, unknown>;
  image?: File;
  created: number;
  receipt?: number;
  rejected?: string;
};
type Receipt = {
  queued: boolean;
  incident?: Incident;
  attachmentPending?: boolean;
  memoryOnly?: boolean;
};
const accountKey = "aapda.offline-user";
const changed = () => window.dispatchEvent(new Event("outboxchanged"));
let installError = "";
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  navigator.serviceWorker.register("/sw.js").catch(() => {
    installError =
      "Offline restart unavailable. Reconnect and reload to retry.";
    changed();
  });
}

export function rememberAccount(
  user: { id: number; email: string; role: string } | null,
) {
  try {
    if (user)
      localStorage.setItem(
        accountKey,
        JSON.stringify({ id: user.id, email: user.email }),
      );
    else localStorage.removeItem(accountKey);
  } catch {
    /* Storage may be disabled. Never treat a local identity as a valid session. */
  }
}
export function offlineAccount(): User | null {
  try {
    const user = JSON.parse(localStorage.getItem(accountKey) || "null");
    if (Number.isSafeInteger(user?.id) && typeof user.email === "string")
      return { id: user.id, email: user.email, role: "citizen" };
  } catch {
    /* Corrupt or unavailable storage. */
  }
  return null;
}

function store<T>(
  mode: IDBTransactionMode,
  request: (s: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((resolve, reject) => {
    const database = indexedDB.open("aapda-outbox", 1);
    database.onupgradeneeded = () => {
      database.result
        .createObjectStore("items", { keyPath: "key" })
        .createIndex("owner", "owner");
    };
    database.onerror = () => reject(database.error);
    database.onsuccess = () => {
      const db = database.result;
      try {
        const tx = db.transaction("items", mode);
        const op = request(tx.objectStore("items"));
        tx.oncomplete = () => resolve(op.result);
        tx.onabort = () => reject(tx.error);
      } catch (err) {
        reject(err);
      } finally {
        db.close();
      }
    };
  });
}
// Some profiles forbid IndexedDB or run out of storage. Still allow an online
// report. Keep its UUID stable on retries while this tab is alive.
const volatile = new Map<string, Pending>();
async function list(owner: number): Promise<Pending[]> {
  const local = [...volatile.values()].filter((i) => i.owner === owner);
  try {
    const stored: Pending[] = await store("readonly", (s) =>
      s.index("owner").getAll(owner),
    );
    return stored.concat(local);
  } catch {
    if (!local.length) throw new Error(storageError);
    return local;
  }
}
async function save(item: Pending) {
  if (volatile.has(item.key)) volatile.set(item.key, item);
  else await store("readwrite", (s) => s.put(item));
}
async function remove(key: string) {
  if (!volatile.delete(key)) await store("readwrite", (s) => s.delete(key));
}
const storageError =
  "Device storage unavailable. Check free space and site permissions.";
const permanent = (err: unknown) =>
  err instanceof ApiError &&
  [400, 404, 409, 410, 413, 415, 422].includes(err.status);

// Serialize a submission with reconnect events, across tabs where Web Locks are
// available. The API's account + UUID constraint is authoritative in every case.
async function exclusive<T>(
  scope: string,
  action: () => Promise<T>,
): Promise<T> {
  return navigator.locks
    ? navigator.locks.request("aapda-sync-" + scope, action)
    : action();
}
async function send(item: Pending, initial = false): Promise<Receipt> {
  let incident: Incident | undefined;
  const { key, owner, image } = item;
  try {
    const current = await api<User>(
      "/me",
      "GET",
      undefined,
      owner,
      AbortSignal.timeout(10000),
    );
    if (current.id !== owner || (item.email && current.email !== item.email))
      throw new Error("Sign in with the original account to synchronize.");
    if (!item.receipt) {
      incident = await api<Incident>(
        "/incidents",
        "POST",
        item.data,
        owner,
        AbortSignal.timeout(15000),
      );
      if (!Number.isSafeInteger(incident?.id) || incident.reporter_id !== owner)
        throw new Error("Unconfirmed receipt. Retry synchronization.");
      item.receipt = incident.id;
      if (image) {
        await save(item);
        window.dispatchEvent(new Event("reportsynced"));
        return { queued: false, incident, attachmentPending: true };
      }
    }
    if (image) {
      const form = new FormData();
      form.append("file", image);
      incident = await api<Incident>(
        "/incidents/" + item.receipt + "/image",
        "POST",
        form,
        owner,
      );
      if (!incident?.has_image)
        throw new Error("Photo receipt was not confirmed.");
    }
    await remove(key);
    window.dispatchEvent(new Event("reportsynced"));
    return { queued: false, incident };
  } catch (err) {
    if (permanent(err)) {
      if (initial && !item.receipt) {
        await remove(key);
        throw err;
      }
      item.rejected =
        (item.receipt
          ? "Report received. Photo rejected. "
          : "Report rejected. ") + problem(err);
      await save(item);
    }
    if (!initial) throw err;
    return {
      queued: !item.receipt,
      incident,
      attachmentPending: Boolean(item.receipt && image),
    };
  } finally {
    changed();
  }
}

// Lock a single UUID and re-read it after acquiring the lock. Do not
// resurrect records that a second tab already acknowledged and removed.
async function replay(key: string, photo: boolean) {
  return exclusive(key, async () => {
    const current: Pending | undefined =
      volatile.get(key) ?? (await store("readonly", (s) => s.get(key)));
    if (current && !current.rejected && Boolean(current.receipt) === photo)
      await send(current);
  });
}

export async function submitReport(
  owner: number,
  data: Record<string, unknown>,
  image?: File,
): Promise<Receipt> {
  const key = crypto.randomUUID();
  const identity = offlineAccount();
  const item: Pending = {
    key,
    owner,
    email: identity?.id === owner ? identity.email : "",
    data: { ...data, client_id: key },
    image,
    created: Date.now(),
  };
  const result: Receipt = await exclusive(key, async () => {
    try {
      await save(item);
    } catch {
      if (!navigator.onLine)
        throw new Error(storageError + " Report was not sent or saved.");
      volatile.set(key, item);
    }
    changed();
    return navigator.onLine ? send(item, true) : { queued: true };
  });
  if (result.attachmentPending) void replay(key, true).catch(changed);
  return { ...result, memoryOnly: volatile.has(key) };
}

export function useQueue(owner: number) {
  const [online, setOnline] = useState(navigator.onLine);
  const [pending, setPending] = useState(0);
  const [memoryOnly, setMemoryOnly] = useState(false);
  const [rejected, setRejected] = useState<string[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    if (!owner) return;
    try {
      const items = await list(owner);
      setMemoryOnly(items.some((i) => volatile.has(i.key)));
      setPending(items.length);
      setRejected(items.flatMap((i) => (i.rejected ? [i.rejected] : [])));
    } catch {
      setPending(0);
      setMemoryOnly(false);
      setRejected([]);
      setError(storageError);
    }
  }, [owner]);
  const retry = useCallback(async () => {
    setOnline(navigator.onLine);
    if (!owner || !navigator.onLine) return refresh();
    setSyncing(true);
    try {
      await exclusive("drain-" + owner, async () => {
        const items = (await list(owner)).filter(
          (i) => !i.rejected && !i.receipt,
        );
        items.sort(
          (a, b) =>
            Number(!!b.data.sos) - Number(!!a.data.sos) ||
            a.created - b.created,
        );
        let failure: unknown;
        for (const photo of [false, true]) {
          const batch = photo
            ? (await list(owner)).filter((i) => !i.rejected && i.receipt)
            : items;
          for (const item of batch) {
            if (!navigator.onLine) return;
            try {
              await replay(item.key, photo);
            } catch (err) {
              if (
                err instanceof ApiError &&
                [401, 403, 429].includes(err.status)
              )
                throw err;
              if (!permanent(err)) failure = err;
            }
          }
        }
        if (failure) throw failure;
      });
      setError("");
    } catch (err) {
      setError(problem(err));
    } finally {
      setSyncing(false);
      await refresh();
    }
  }, [owner, refresh]);
  const discardRejected = async () => {
    try {
      await exclusive("drain-" + owner, async () => {
        for (const item of await list(owner))
          if (item.rejected) await remove(item.key);
      });
      changed();
      setError("");
    } catch {
      setError(storageError);
    }
  };
  useEffect(() => {
    const disconnect = () => setOnline(false);
    const sync = () => {
      void retry();
    };
    window.addEventListener("online", sync);
    window.addEventListener("offline", disconnect);
    window.addEventListener("outboxchanged", refresh);
    const timer = window.setInterval(sync, 30000);
    sync();
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", disconnect);
      window.removeEventListener("outboxchanged", refresh);
      clearInterval(timer);
    };
  }, [retry, refresh]);
  return {
    online,
    pending,
    memoryOnly,
    rejected: rejected.length,
    syncing,
    error: rejected[0] || error || installError,
    retry,
    discardRejected,
  };
}
