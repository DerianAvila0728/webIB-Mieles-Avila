<script lang="ts">
  import { supabase } from './lib/supabase';
  import { sesionState, verificarSesion, cerrarSesionGlobal } from './lib/sesion.svelte';
  import AsistenteIA from './componentes/AsistenteIA.svelte';
  import { recibirCupon } from './cupon';
  import type { PropuestaIA } from './asistente';

  let { alRegistrar = async () => {} }: { alRegistrar?: () => Promise<void> } = $props();

  let email = $state('');
  let password = $state('');
  let mensajeAuth = $state('');
  let errorAuth = $state('');
  let cargandoAuth = $state(false);
  let aceptaContacto = $state(false);

  let planId = $state(1);
  let estadoInicial = $state<'Activa' | 'Pendiente'>('Pendiente');
  let fechaFin = $state('2026-12-31');
  let rutinaNota = $state('');
  let mensajeForm = $state('');
  let errorForm = $state('');
  let guardandoForm = $state(false);

  function aplicarPropuestaIA(propuesta: PropuestaIA) {
    planId = propuesta.plan_id;
    estadoInicial = propuesta.estado;
    rutinaNota = propuesta.rutina;
    document.getElementById('plan-select')?.focus();
  }

  async function registrarEventoEmbudo(correoUsuario: string) {
    const cupon = recibirCupon();
    if (!cupon) return;
    try {
      await supabase.from('eventos_embudo').insert([
        {
          origen: cupon.origen,
          correo: correoUsuario,
          registro_en: new Date().toISOString(),
          cupon_usado: cupon.codigo,
        },
      ]);
    } catch {
      // No bloquea el registro principal
    }
  }

  async function iniciarSesion(e: Event) {
    e.preventDefault();
    errorAuth = '';
    mensajeAuth = '';

    if (!email.trim() || !password.trim()) {
      errorAuth = 'Ingrese su correo y contraseña.';
      return;
    }

    cargandoAuth = true;
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    cargandoAuth = false;

    if (error || !data.session) {
      errorAuth = 'No se pudo iniciar sesión. Verifique sus credenciales o confirme su correo.';
      return;
    }

    await verificarSesion();
    mensajeAuth = `Sesión iniciada como ${data.user?.email}.`;
  }

  async function crearCuenta() {
    errorAuth = '';
    mensajeAuth = '';

    if (!email.trim() || !password.trim()) {
      errorAuth = 'Ingrese un correo y una contraseña (mínimo 6 caracteres) para registrarse.';
      return;
    }

    cargandoAuth = true;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { acepta_contacto: aceptaContacto },
      },
    });
    cargandoAuth = false;

    if (error) {
      errorAuth = 'No se pudo crear la cuenta: ' + error.message;
      return;
    }

    await registrarEventoEmbudo(email.trim());

    if (data.session) {
      await verificarSesion();
      mensajeAuth = 'Cuenta creada e inicio de sesión exitoso.';
    } else {
      mensajeAuth = 'Cuenta creada. Revise su bandeja de entrada para confirmar su correo antes de entrar.';
    }
  }

  async function salir() {
    await cerrarSesionGlobal();
    mensajeAuth = 'Sesión cerrada correctamente.';
  }

  async function registrarSuscripcion(e: Event) {
    e.preventDefault();
    errorForm = '';
    mensajeForm = '';

    if (!sesionState.autenticado) {
      errorForm = 'Debe iniciar sesión antes de registrar una suscripción.';
      return;
    }

    if (!fechaFin) {
      errorForm = 'Seleccione una fecha de vencimiento.';
      document.getElementById('fecha-fin')?.focus();
      return;
    }

    guardandoForm = true;
    const { data: nuevaSub, error } = await supabase
      .from('suscripciones')
      .insert([
        {
          usuario_id: 1,
          plan_id: Number(planId),
          estado: estadoInicial,
          fin: fechaFin,
        },
      ])
      .select()
      .single();

    if (!error && nuevaSub && rutinaNota.trim()) {
      await supabase.from('asistencias').insert([
        {
          suscripcion_id: nuevaSub.id,
          ingreso: new Date().toISOString().slice(0, 10),
          nota: `Objetivo IA: ${rutinaNota.trim()}`,
        },
      ]);
    }

    guardandoForm = false;

    if (error) {
      errorForm = 'No se pudo guardar la suscripción. Verifique su conexión o permisos.';
      return;
    }

    mensajeForm = `Suscripción #${nuevaSub.id} registrada correctamente en estado "${estadoInicial}".`;
    rutinaNota = '';
    await alRegistrar();
  }
</script>

<div class="grid-formularios">
  <section class="card" aria-labelledby="titulo-auth">
    <h2 id="titulo-auth">Acceso y Registro de Socios</h2>

    {#if sesionState.autenticado}
      <p class="estado-ok" role="status">Conectado como <strong>{sesionState.correo}</strong></p>
      <button type="button" class="btn-peligro" onclick={salir}>Cerrar sesión</button>
    {:else}
      <form onsubmit={iniciarSesion} novalidate>
        <div class="campo">
          <label for="correo-auth">Correo electrónico</label>
          <input id="correo-auth" type="email" bind:value={email} required />
        </div>

        <div class="campo">
          <label for="pass-auth">Contraseña</label>
          <input id="pass-auth" type="password" bind:value={password} required />
        </div>

        <div class="campo-check">
          <input id="check-contacto" type="checkbox" bind:checked={aceptaContacto} />
          <label for="check-contacto">
            ¿Podemos escribirte para una pregunta corta sobre tu experiencia? (opcional)
          </label>
        </div>

        <p class="nota-priv">
          Al registrarte aceptas nuestro <a href="#/privacidad">Aviso de privacidad</a>.
        </p>

        <div class="botones">
          <button type="submit" disabled={cargandoAuth}>Iniciar sesión</button>
          <button type="button" class="btn-secundario" disabled={cargandoAuth} onclick={crearCuenta}>
            Crear cuenta
          </button>
        </div>
      </form>
    {/if}

    {#if mensajeAuth}<p role="status" class="msg-ok">{mensajeAuth}</p>{/if}
    {#if errorAuth}<p role="alert" class="msg-err">{errorAuth}</p>{/if}
  </section>

  <section class="card" aria-labelledby="titulo-nueva-sub">
    <h2 id="titulo-nueva-sub">Nueva Suscripción al Gimnasio</h2>

    <AsistenteIA onProponer={aplicarPropuestaIA} />

    <form onsubmit={registrarSuscripcion} novalidate>
      <div class="campo">
        <label for="plan-select">Plan de membresía</label>
        <select id="plan-select" bind:value={planId}>
          <option value={1}>Plan 1 — Básico Mensual ($29.99)</option>
          <option value={2}>Plan 2 — Pro Trimestral ($79.99)</option>
          <option value={3}>Plan 3 — VIP Anual ($249.99)</option>
        </select>
      </div>

      <div class="campo">
        <label for="estado-select">Estado inicial</label>
        <select id="estado-select" bind:value={estadoInicial}>
          <option value="Pendiente">Pendiente (para pagar en línea)</option>
          <option value="Activa">Activa</option>
        </select>
      </div>

      <div class="campo">
        <label for="rutina-nota">Rutina / objetivo inicial (opcional)</label>
        <input
          id="rutina-nota"
          type="text"
          bind:value={rutinaNota}
          placeholder="Ej. Fuerza e hipertrofia"
        />
      </div>

      <div class="campo">
        <label for="fecha-fin">Fecha de vencimiento</label>
        <input id="fecha-fin" type="date" bind:value={fechaFin} required />
      </div>

      <button type="submit" disabled={guardandoForm}>
        {guardandoForm ? 'Guardando...' : 'Registrar suscripción'}
      </button>
    </form>

    {#if mensajeForm}<p role="status" class="msg-ok">{mensajeForm}</p>{/if}
    {#if errorForm}<p role="alert" class="msg-err">{errorForm}</p>{/if}
  </section>
</div>

<style>
  .grid-formularios {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 1.5rem;
  }
  .card {
    background: #1e1e1e;
    padding: 1.5rem;
    border-radius: 8px;
    border: 1px solid #374151;
    color: #f3f4f6;
  }
  .campo {
    display: flex;
    flex-direction: column;
    margin-bottom: 1rem;
  }
  .campo-check {
    display: flex;
    align-items: flex-start;
    gap: 0.5rem;
    margin-bottom: 0.75rem;
    font-size: 0.9rem;
  }
  .campo-check input {
    margin-top: 0.2rem;
    width: auto;
  }
  label {
    font-weight: bold;
    margin-bottom: 0.35rem;
  }
  input,
  select {
    padding: 0.55rem;
    background: #27272a;
    border: 1px solid #52525b;
    border-radius: 4px;
    color: #ffffff;
    font-size: 1rem;
  }
  .nota-priv {
    font-size: 0.85rem;
    color: #d1d5db;
    margin-bottom: 1rem;
  }
  .nota-priv a {
    color: #c4b5fd;
    text-decoration: underline;
  }
  .botones {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
  }
  button {
    background: #7c3aed;
    color: #ffffff;
    border: none;
    padding: 0.65rem 1.1rem;
    border-radius: 6px;
    font-weight: bold;
    cursor: pointer;
  }
  button:hover:not(:disabled) {
    background: #6d28d9;
  }
  .btn-secundario {
    background: #374151;
  }
  .btn-peligro {
    background: #dc2626;
  }
  .msg-ok,
  .estado-ok {
    background: #14532d;
    color: #bbf7d0;
    padding: 0.7rem;
    border-radius: 6px;
    margin-top: 0.85rem;
  }
  .msg-err {
    background: #7f1d1d;
    color: #fecaca;
    padding: 0.7rem;
    border-radius: 6px;
    margin-top: 0.85rem;
    font-weight: bold;
  }
</style>