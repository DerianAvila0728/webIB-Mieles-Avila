import { supabase } from './supabase';

export interface AsistenciaPendiente {
  idLocal?: number;
  suscripcion_id: number;
  ingreso: string;
  nota: string;
  estadoSync: 'Pendiente' | 'Conflicto';
  detalleConflicto?: string;
  creadoEn: string;
}

const DB_NAME = 'gym_wellness_offline_db';
const STORE_NAME = 'asistencias_pendientes';
const DB_VERSION = 1;

function abrirDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'idLocal', autoIncrement: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function encolarAsistenciaOffline(
  item: Omit<AsistenciaPendiente, 'idLocal' | 'estadoSync' | 'creadoEn'>
): Promise<AsistenciaPendiente> {
  const db = await abrirDB();
  const registro: AsistenciaPendiente = {
    ...item,
    estadoSync: 'Pendiente',
    creadoEn: new Date().toISOString(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.add(registro);
    req.onsuccess = () => {
      registro.idLocal = Number(req.result);
      resolve(registro);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function listarAsistenciasPendientes(
  suscripcionId?: number
): Promise<AsistenciaPendiente[]> {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => {
      const todas = (req.result as AsistenciaPendiente[]) || [];
      resolve(
        suscripcionId !== undefined
          ? todas.filter((x) => x.suscripcion_id === suscripcionId)
          : todas
      );
    };
    req.onerror = () => reject(req.error);
  });
}

async function actualizarItemLocal(item: AsistenciaPendiente): Promise<void> {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function eliminarItemLocal(idLocal: number): Promise<void> {
  const db = await abrirDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(idLocal);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/**
 * Regla de conflicto (Criterio 2.1):
 * Antes de subir una asistencia pendiente, verifica en Supabase el estado actual de la suscripción.
 * Si otro usuario la marcó como 'Vencida' mientras no había señal, prevalece la fuente:
 * se rechaza la sincronización y se marca el conflicto en pantalla.
 */
export async function sincronizarColaAsistencias(): Promise<{
  sincronizadas: number;
  conflictos: number;
}> {
  if (!navigator.onLine) {
    return { sincronizadas: 0, conflictos: 0 };
  }

  const pendientes = await listarAsistenciasPendientes();
  const porSubir = pendientes.filter((p) => p.estadoSync === 'Pendiente');

  let sincronizadas = 0;
  let conflictos = 0;

  for (const item of porSubir) {
    if (item.idLocal === undefined) continue;

    // 1. Consultar estado real en la fuente (Supabase)
    const { data: subActual, error: errConsulta } = await supabase
      .from('suscripciones')
      .select('id, estado')
      .eq('id', item.suscripcion_id)
      .single();

    if (errConsulta || !subActual) {
      // Si sigue sin haber respuesta real de red, detener y reintentar luego
      break;
    }

    // 2. Aplicar regla de conflicto
    if (subActual.estado === 'Vencida') {
      item.estadoSync = 'Conflicto';
      item.detalleConflicto =
        'Conflicto resuelto: la suscripción pasó a Vencida en el servidor mientras estabas sin señal; asistencia no aplicada.';
      await actualizarItemLocal(item);
      conflictos++;
      continue;
    }

    // 3. Si está vigente (Activa, Pagada o Pendiente), subir asistencia a Supabase
    const { error: errInsert } = await supabase.from('asistencias').insert([
      {
        suscripcion_id: item.suscripcion_id,
        ingreso: item.ingreso,
        nota: item.nota,
      },
    ]);

    if (!errInsert) {
      await eliminarItemLocal(item.idLocal);
      sincronizadas++;
    }
  }

  return { sincronizadas, conflictos };
}