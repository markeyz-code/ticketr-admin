const DB_NAME = 'ticketr_offline_gate';
const DB_VERSION = 1;
const STORE_MANIFESTS = 'manifests';
const STORE_QUEUE = 'sync_queue';
const STORE_META = 'meta';

export interface OfflineTicketRecord {
  id: string;
  ticketNumber: string;
  attendeeName: string | null;
  attendeeEmail: string | null;
  tierName: string;
  departmentCode: string | null;
  orderNumber: string | null;
  status: 'ISSUED' | 'CHECKED_IN' | 'CANCELLED';
  checkedInAt: string | null;
  lastEntryAt: string | null;
  reentryCount: number;
  qrCodeHash: string;
  qrSeed?: string;
  isGroupTicket?: boolean;
  groupSize?: number;
  seatIndex?: number;
  claimedAt?: string | null;
}

export interface OfflineEventManifest {
  eventId: string;
  event: {
    id: string;
    title: string;
    status: string;
    startDate?: string;
    endDate?: string;
    checkInStart?: string;
    checkInEnd?: string;
    requireIdAtGate?: boolean;
    identityLabel?: string;
    reentryEnabled?: boolean;
    reentryCooldownMinutes?: number;
    reentryMax?: number;
  };
  generatedAt: string;
  savedAt: number;
  tickets: OfflineTicketRecord[];
}

export interface QueuedOfflineScan {
  idempotencyKey: string;
  eventId: string;
  ticketId: string;
  ticketNumber?: string;
  attendeeName?: string | null;
  scannedAt: string;
  identityConfirmed: boolean;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MANIFESTS)) {
        db.createObjectStore(STORE_MANIFESTS, { keyPath: 'eventId' });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: 'idempotencyKey' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

async function withStore<T>(
  storeName: string,
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}

export async function saveOfflineEventsList(events: any[]): Promise<void> {
  try {
    await withStore(STORE_META, 'readwrite', (s) =>
      s.put({ key: 'events_list', value: events, savedAt: Date.now() }),
    );
  } catch {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('ticketr_scanner_events', JSON.stringify(events));
    }
  }
}

export async function loadOfflineEventsList(): Promise<any[]> {
  try {
    const row = await withStore<any>(STORE_META, 'readonly', (s) => s.get('events_list'));
    if (Array.isArray(row?.value)) return row.value;
  } catch {
    /* fallback below */
  }
  if (typeof localStorage !== 'undefined') {
    try {
      return JSON.parse(localStorage.getItem('ticketr_scanner_events') || '[]');
    } catch {
      return [];
    }
  }
  return [];
}

export async function saveOfflineManifest(
  eventId: string,
  payload: Omit<OfflineEventManifest, 'eventId' | 'savedAt'>,
): Promise<OfflineEventManifest> {
  const record: OfflineEventManifest = {
    eventId,
    event: payload.event,
    generatedAt: payload.generatedAt,
    savedAt: Date.now(),
    tickets: payload.tickets || [],
  };
  await withStore(STORE_MANIFESTS, 'readwrite', (s) => s.put(record));
  return record;
}

export async function loadOfflineManifest(
  eventId: string,
): Promise<OfflineEventManifest | null> {
  if (!eventId) return null;
  try {
    const record = await withStore<OfflineEventManifest | undefined>(
      STORE_MANIFESTS,
      'readonly',
      (s) => s.get(eventId),
    );
    return record || null;
  } catch {
    return null;
  }
}

export async function updateOfflineManifestTicket(
  eventId: string,
  ticketId: string,
  patch: Partial<OfflineTicketRecord>,
): Promise<void> {
  const manifest = await loadOfflineManifest(eventId);
  if (!manifest) return;
  const idx = manifest.tickets.findIndex((t) => t.id === ticketId);
  if (idx === -1) return;
  manifest.tickets[idx] = { ...manifest.tickets[idx], ...patch };
  await withStore(STORE_MANIFESTS, 'readwrite', (s) => s.put(manifest));
}

export async function enqueueOfflineScan(scan: QueuedOfflineScan): Promise<void> {
  await withStore(STORE_QUEUE, 'readwrite', (s) => s.put(scan));
}

export async function getOfflineSyncQueue(): Promise<QueuedOfflineScan[]> {
  try {
    const rows = await withStore<QueuedOfflineScan[]>(STORE_QUEUE, 'readonly', (s) =>
      s.getAll(),
    );
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export async function removeOfflineSyncedScans(keys: string[]): Promise<void> {
  if (!keys.length) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, 'readwrite');
    const store = tx.objectStore(STORE_QUEUE);
    for (const key of keys) store.delete(key);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}
