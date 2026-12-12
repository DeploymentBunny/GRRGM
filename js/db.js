const DB_NAME = 'grrgm';
const DB_VERSION = 1;
const STORES = ['profile', 'history', 'state'];

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
  });
}

export function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('profile')) db.createObjectStore('profile', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('history')) db.createObjectStore('history', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('state')) db.createObjectStore('state', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function getRecord(storeName, id) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const result = await requestToPromise(tx.objectStore(storeName).get(id));
  db.close();
  return result;
}

export async function getAllRecords(storeName) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readonly');
  const result = await requestToPromise(tx.objectStore(storeName).getAll());
  db.close();
  return result;
}

export async function putRecord(storeName, record) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(record);
  await transactionDone(tx);
  db.close();
  return record;
}

export async function putProfileAndActivate(profile) {
  const db = await openDatabase();
  const tx = db.transaction(['profile', 'state'], 'readwrite');
  tx.objectStore('profile').put(profile);
  tx.objectStore('state').put({ id: 'active-profile', profileId: profile.id });
  try {
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function deleteRecord(storeName, id) {
  const db = await openDatabase();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(id);
  await transactionDone(tx);
  db.close();
}

export async function deleteMotorcycle(profileId) {
  const db = await openDatabase();
  const tx = db.transaction(STORES, 'readwrite');
  const profiles = tx.objectStore('profile');
  const history = tx.objectStore('history');
  const state = tx.objectStore('state');
  const remaining = profiles.getAll();
  remaining.onsuccess = () => {
    const next = remaining.result.find(profile => profile.id === 'primary' && profile.id !== profileId) ||
      remaining.result.find(profile => profile.id !== profileId);
    if (next) state.put({ id: 'active-profile', profileId: next.id });
    else state.delete('active-profile');
  };
  profiles.delete(profileId);
  state.delete(profileId === 'primary' ? 'current' : `checklist:${profileId}`);
  const cursor = history.openCursor();
  cursor.onsuccess = () => {
    const record = cursor.result;
    if (!record) return;
    if ((record.value.profileId || 'primary') === profileId) record.delete();
    record.continue();
  };
  try {
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function replaceAll(data) {
  const db = await openDatabase();
  const tx = db.transaction(STORES, 'readwrite');
  try {
    for (const storeName of STORES) {
      const store = tx.objectStore(storeName);
      store.clear();
      for (const record of data[storeName] || []) store.put(record);
    }
  } catch (error) {
    tx.abort();
    db.close();
    throw error;
  }
  try {
    await transactionDone(tx);
  } finally {
    db.close();
  }
}

export async function exportAll() {
  const result = {};
  for (const storeName of STORES) result[storeName] = await getAllRecords(storeName);
  return result;
}
