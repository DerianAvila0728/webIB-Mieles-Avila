export interface Usuario {
  id: number;
  nombre: string;
  rol: 'admin' | 'cliente' | string;
}

export interface Plan {
  id: number;
  precio: number;
  dias: number;
}

export interface Suscripcion {
  id: number;
  usuario_id: number;
  plan_id: number;
  estado: 'Pendiente' | 'Activa' | 'Vencida' | 'Pagada';
  fin: string;
}

export interface Pago {
  id: number;
  suscripcion_id: number;
  monto: number;
  foto_url?: string;
}

export interface Asistencia {
  id: number;
  suscripcion_id: number;
  ingreso: string;
  nota: string;
}