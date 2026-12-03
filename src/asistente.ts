import { sesionState } from './lib/sesion.svelte';

const URL_FUNCION = 'https://aqiwzhspancaxhvxlkuj.supabase.co/functions/v1/asistente';
const ANON_KEY = 'sb_publishable_6EcKknEhJsI9YB3beA1Xxw_WxK1Ec90';

export interface PropuestaIA {
  rutina: string;
  plan_id: number;
  estado: 'Activa' | 'Pendiente';
}

export async function pedirPropuesta(payload: {
  text?: string;
  imageBase64?: string;
  imageMime?: string;
  audioBase64?: string;
  audioMime?: string;
}): Promise<PropuestaIA> {
  if (!sesionState.autenticado || !sesionState.token) {
    throw new Error('Inicie sesión para usar el asistente con IA.');
  }

  const controlador = new AbortController();
  const reloj = setTimeout(() => controlador.abort(), 20000);

  try {
    const resp = await fetch(URL_FUNCION, {
      method: 'POST',
      signal: controlador.signal,
      headers: {
        apikey: ANON_KEY,
        Authorization: `Bearer ${sesionState.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    clearTimeout(reloj);
    const datos = await resp.json().catch(() => ({}));

    if (!resp.ok) {
      throw new Error(datos?.error || `Error del asistente (${resp.status}).`);
    }

    return datos as PropuestaIA;
  } catch (err) {
    clearTimeout(reloj);
    if ((err as Error).name === 'AbortError') {
      throw new Error('El asistente tardó demasiado. Llene el formulario a mano.');
    }
    throw err;
  }
}

export function aBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => {
      const resultado = String(lector.result || '');
      const coma = resultado.indexOf(',');
      resolve(coma >= 0 ? resultado.slice(coma + 1) : resultado);
    };
    lector.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    lector.readAsDataURL(blob);
  });
}

export async function achicarFoto(archivo: File): Promise<{ base64: string; mime: string }> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Imagen no válida.'));
      el.src = url;
    });

    const maxLado = 1280;
    let ancho = img.width;
    let alto = img.height;

    if (ancho > maxLado || alto > maxLado) {
      if (ancho >= alto) {
        alto = Math.round((alto * maxLado) / ancho);
        ancho = maxLado;
      } else {
        ancho = Math.round((ancho * maxLado) / alto);
        alto = maxLado;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = ancho;
    canvas.height = alto;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(img, 0, 0, ancho, alto);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('No se pudo comprimir la foto.'))),
        'image/jpeg',
        0.82
      );
    });

    return {
      base64: await aBase64(blob),
      mime: 'image/jpeg',
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}