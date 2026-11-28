import { supabase } from './supabase';

export const sesionState = $state({
  autenticado: false,
  correo: '',
  token: null as string | null,
  cargando: true,
  aviso: ''
});

export async function verificarSesion(): Promise<boolean> {
  sesionState.cargando = true;
  const { data: { session }, error } = await supabase.auth.getSession();

  if (error || !session) {
    sesionState.autenticado = false;
    sesionState.correo = '';
    sesionState.token = null;
    sesionState.cargando = false;
    return false;
  }

  sesionState.autenticado = true;
  sesionState.correo = session.user.email ?? '';
  sesionState.token = session.access_token;
  sesionState.cargando = false;
  sesionState.aviso = '';
  return true;
}

export async function invalidarSesionVencida(): Promise<void> {
  await supabase.auth.signOut();
  sesionState.autenticado = false;
  sesionState.correo = '';
  sesionState.token = null;
  sesionState.aviso = 'Su sesión venció o no es válida. Inicie sesión otra vez.';
}

export async function cerrarSesionGlobal(): Promise<void> {
  await supabase.auth.signOut();
  sesionState.autenticado = false;
  sesionState.correo = '';
  sesionState.token = null;
  sesionState.aviso = '';
}