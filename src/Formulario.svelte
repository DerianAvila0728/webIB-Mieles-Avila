<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from './lib/supabase';
  import { sesionState, verificarSesion, cerrarSesionGlobal } from './lib/sesion.svelte';

  let { alRegistrar = async () => {} }: { alRegistrar?: () => Promise<void> } = $props();

  let emailLogin = $state('');
  let passwordLogin = $state('');
  let mensajeSesion = $state('');

  let rutina = $state('');
  let clienteNombre = $state('');
  let planesDisponibles = $state<any[]>([]);
  let planSeleccionadoId = $state<number>(1);
  let estadoSeleccionado = $state('Pendiente');
  let mensaje = $state('');
  let errorMsg = $state('');
  let guardando = $state(false);

  const CLAVE_BORRADOR = 'gym.borrador';

  onMount(async () => {
    const { data, error } = await supabase.from('planes').select('*');
    if (!error && data) {
      planesDisponibles = data;
      if (data.length > 0) {
        planSeleccionadoId = data[0].id;
      }
    }

    const borradorGuardado = sessionStorage.getItem(CLAVE_BORRADOR);
    if (borradorGuardado) {
      try {
        const datos = JSON.parse(borradorGuardado);
        rutina = datos.rutina || '';
        clienteNombre = datos.clienteNombre || '';
      } catch {
        // Ignorar borrador inválido
      }
    }
  });

  function guardarBorrador() {
    sessionStorage.setItem(CLAVE_BORRADOR, JSON.stringify({ rutina, clienteNombre }));
  }

  async function iniciarSesion(event: Event) {
    event.preventDefault();
    mensajeSesion = 'Iniciando sesión...';

    const { error } = await supabase.auth.signInWithPassword({
      email: emailLogin,
      password: passwordLogin
    });

    if (error) {
      mensajeSesion = 'Error: correo o contraseña incorrectos.';
    } else {
      mensajeSesion = '';
      emailLogin = '';
      passwordLogin = '';
      await verificarSesion();
      await alRegistrar();
    }
  }

  async function registrarse(event: Event) {
    event.preventDefault();
    mensajeSesion = 'Registrando nuevo usuario...';

    const { error } = await supabase.auth.signUp({
      email: emailLogin,
      password: passwordLogin
    });

    if (error) {
      mensajeSesion = 'Error al registrarse: ' + error.message;
    } else {
      mensajeSesion = 'Registro completado. Revisa tu correo o pulsa Entrar.';
    }
  }

  async function cerrarSesion() {
    await cerrarSesionGlobal();
    mensajeSesion = 'Sesión cerrada.';
  }

  async function registrarSuscripcionCompleta(event: Event) {
    event.preventDefault();
    mensaje = '';
    errorMsg = '';
    guardando = true;

    try {
      const { data: usuarioData, error: userError } = await supabase
        .from('usuarios')
        .insert([{ nombre: clienteNombre, rol: 'cliente' }])
        .select()
        .single();

      if (userError) throw new Error('Error al registrar usuario: ' + userError.message);

      const planElegido = planesDisponibles.find((p) => p.id === Number(planSeleccionadoId));
      const diasPlan = planElegido ? planElegido.dias : 30;
      const precioPlan = planElegido ? planElegido.precio : 29.99;
      const fechaFin = new Date(Date.now() + diasPlan * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const { data: suscripcionData, error: suscripcionError } = await supabase
        .from('suscripciones')
        .insert([
          {
            usuario_id: usuarioData.id,
            plan_id: Number(planSeleccionadoId),
            estado: estadoSeleccionado,
            fin: fechaFin
          }
        ])
        .select()
        .single();

      if (suscripcionError) throw new Error('Error al registrar suscripción: ' + suscripcionError.message);

      const { error: pagoError } = await supabase.from('pagos').insert([
        {
          suscripcion_id: suscripcionData.id,
          monto: precioPlan,
          foto_url: rutina ? `${rutina.toLowerCase().replace(/\s+/g, '_')}.jpg` : 'comprobante_registro.jpg'
        }
      ]);

      if (pagoError) throw new Error('Error al registrar el pago inicial: ' + pagoError.message);

      const { error: asistenciaError } = await supabase.from('asistencias').insert([
        {
          suscripcion_id: suscripcionData.id,
          ingreso: new Date().toISOString(),
          nota: rutina ? `Registro inicial: ${rutina}` : 'Apertura de membresía'
        }
      ]);

      if (asistenciaError) throw new Error('Error al registrar la asistencia inicial: ' + asistenciaError.message);

      sessionStorage.removeItem(CLAVE_BORRADOR);
      mensaje = 'Suscripción, pago y asistencia registrados con éxito.';
      rutina = '';
      clienteNombre = '';
      await alRegistrar();
    } catch (err: any) {
      errorMsg = err?.message || 'Error: no hubo respuesta de Supabase. No se pudo guardar.';
    } finally {
      guardando = false;
    }
  }
</script>

<section class="form-card" aria-labelledby="titulo-acceso">
  {#if !sesionState.autenticado}
    <h2 id="titulo-acceso">Acceso y Registro de Cuenta</h2>
    {#if mensajeSesion}
      <p role="status" class="aviso-warn">{mensajeSesion}</p>
    {/if}

    <form onsubmit={iniciarSesion} class="bloque-sesion">
      <div class="form-group">
        <label for="email">Correo Electrónico</label>
        <input type="email" id="email" bind:value={emailLogin} required autocomplete="username" />
      </div>
      <div class="form-group">
        <label for="password">Contraseña</label>
        <input type="password" id="password" bind:value={passwordLogin} required autocomplete="current-password" />
      </div>

      <p class="privacidad-enlace">
        Al registrarte o usar el servicio aceptas nuestro <a href="#/privacidad">Aviso de privacidad</a>.
      </p>

      <div class="fila-botones">
        <button type="submit" class="btn-submit">Entrar</button>
        <button type="button" onclick={registrarse} class="btn-secundario">Registrarse</button>
      </div>
    </form>
  {:else}
    <div class="barra-sesion">
      <span class="texto-ok">Sesión activa: {sesionState.correo}</span>
      <button type="button" onclick={cerrarSesion} class="btn-cerrar">Cerrar sesión</button>
    </div>
  {/if}

  <h2 id="titulo-nuevo">Nueva Suscripción o Rutina</h2>

  {#if mensaje}
    <p role="status" class="texto-ok">{mensaje}</p>
  {/if}
  {#if errorMsg}
    <p role="alert" class="texto-error">{errorMsg}</p>
  {/if}

  <form onsubmit={registrarSuscripcionCompleta}>
    <div class="form-group">
      <label for="rutina">Rutina / Plan <span aria-hidden="true">*</span></label>
      <input
        type="text"
        id="rutina"
        bind:value={rutina}
        oninput={guardarBorrador}
        required
        autocomplete="off"
        placeholder="Ej. Rutina de fuerza"
      />
      <p class="field-help">Campo obligatorio.</p>
    </div>

    <div class="form-group">
      <label for="cliente">Cliente <span aria-hidden="true">*</span></label>
      <input
        type="text"
        id="cliente"
        bind:value={clienteNombre}
        oninput={guardarBorrador}
        required
        autocomplete="name"
        placeholder="Ej. Carlos Mendoza"
      />
    </div>

    <div class="form-group">
      <label for="plan">Seleccionar Plan</label>
      <select id="plan" bind:value={planSeleccionadoId}>
        {#each planesDisponibles as plan}
          <option value={plan.id}>Plan #{plan.id} — ${plan.precio} ({plan.dias} días)</option>
        {:else}
          <option value={1}>Plan estándar (30 días)</option>
        {/each}
      </select>
    </div>

    <div class="form-group">
      <label for="estado">Estado</label>
      <select id="estado" bind:value={estadoSeleccionado}>
        <option value="Pendiente">Pendiente</option>
        <option value="Activa">Activa</option>
        <option value="Vencida">Vencida</option>
      </select>
    </div>

    <button type="submit" class="btn-submit" disabled={!sesionState.autenticado || guardando}>
      {guardando ? 'Guardando...' : 'Registrar suscripción'}
    </button>

    {#if !sesionState.autenticado}
      <p class="field-help texto-error">Debes iniciar sesión arriba para registrar una suscripción.</p>
    {/if}
  </form>
</section>

<style>
  .form-card {
    background: #1e1e1e;
    padding: 1.5rem;
    border-radius: 8px;
    border: 1px solid #374151;
    color: #f3f4f6;
  }
  .bloque-sesion {
    margin-bottom: 1.75rem;
    padding-bottom: 1.25rem;
    border-bottom: 1px solid #374151;
  }
  .barra-sesion {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.5rem;
    padding-bottom: 1rem;
    border-bottom: 1px solid #374151;
  }
  .form-group { margin-bottom: 1rem; }
  .form-group label { display: block; margin-bottom: 0.4rem; font-weight: bold; }
  .form-group input, .form-group select {
    width: 100%;
    padding: 0.55rem;
    background: #2a2a2a;
    border: 1px solid #4b5563;
    color: #fff;
    border-radius: 4px;
  }
  .field-help { font-size: 0.85rem; color: #d1d5db; margin-top: 0.25rem; }
  .privacidad-enlace a { color: #c4b5fd; text-decoration: underline; }
  .fila-botones { display: flex; gap: 0.75rem; margin-top: 0.75rem; }
  .btn-submit {
    background-color: #7c3aed;
    color: #fff;
    padding: 0.7rem 1.3rem;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-weight: bold;
  }
  .btn-submit:disabled { opacity: 0.5; cursor: not-allowed; }
  .btn-secundario {
    background-color: #2563eb;
    color: #fff;
    padding: 0.7rem 1.3rem;
    border: none;
    border-radius: 4px;
    cursor: pointer;
    font-weight: bold;
  }
  .btn-cerrar {
    background-color: #dc2626;
    color: #fff;
    border: none;
    padding: 0.45rem 0.9rem;
    border-radius: 4px;
    cursor: pointer;
    font-weight: bold;
  }
  .texto-ok { color: #86efac; font-weight: bold; }
  .texto-error { color: #fca5a5; font-weight: bold; }
  .aviso-warn { color: #fde68a; font-weight: bold; }
</style>