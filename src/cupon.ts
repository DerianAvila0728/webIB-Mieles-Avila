const CLAVE_CUPON = 'gym.cupon';

export interface CuponActivo {
  codigo: string;
  origen: string;
}

export function recibirCupon(): CuponActivo | null {
  const params = new URLSearchParams(window.location.search);
  const ref = params.get('ref')?.trim();

  if (ref) {
    const cupon: CuponActivo = {
      codigo: 'BIENVENIDA10',
      origen: ref.toLowerCase(),
    };
    localStorage.setItem(CLAVE_CUPON, JSON.stringify(cupon));
    return cupon;
  }

  const guardado = localStorage.getItem(CLAVE_CUPON);
  if (guardado) {
    try {
      return JSON.parse(guardado) as CuponActivo;
    } catch {
      return null;
    }
  }
  return null;
}

export function gastarCupon(): void {
  localStorage.removeItem(CLAVE_CUPON);
}