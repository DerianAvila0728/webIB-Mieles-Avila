<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from './lib/supabase';
  import { sesionState, verificarSesion, invalidarSesionVencida } from './lib/sesion.svelte';
  import type { Suscripcion } from './tipos';
  import Formulario from './Formulario.svelte';
  import DetalleSuscripcion from './componentes/DetalleSuscripcion.svelte';
  import AvisoPrivacidad from './componentes/AvisoPrivacidad.svelte';

  let suscripciones = $state<Suscripcion[]>([]);
  let cargandoLista = $state(true);
  let errorRed = $state('');
  let rutaHash = $state(window.location.hash || '#/suscripciones');

  let filtroEstado = $state('Todos');
  const CLAVE_FILTRO = 'gym.filtro';

  let suscripcionesFiltradas = $derived(
    filtroEstado === 'Todos'
      ? suscripciones
      : suscripciones.filter((s) => s.estado === filtroEstado)
  );

  let idDetalle = $derived.by(() => {
    const match = rutaHash.match(/^#\/suscripciones\/(\d+)$/);
    return match ? Number(match[1]) : null;
  });

  let suscripcionActual = $derived(
    idDetalle !== null ? suscripciones.find((s) => s.id === idDetalle) ?? null : null
  );

  onMount(() => {
    const manejarHash = () => {
      rutaHash = window.location.hash || '#/suscripciones';
    };
    window.addEventListener('hashchange', manejarHash);

    (async () => {
      const filtroGuardado = localStorage.getItem(CLAVE_FILTRO);
      if (filtroGuardado && ['Todos', 'Activa', 'Pendiente', 'Vencida'].includes(filtroGuardado)) {
        filtroEstado = filtroGuardado;
      }

      await verificarSesion();
      await cargarListado();
    })();

    return () => window.removeEventListener('hashchange', manejarHash);
  });

  function manejarCambioFiltro(event: Event) {
    const select = event.target as HTMLSelectElement;
    filtroEstado = select.value;
    localStorage.setItem(CLAVE_FILTRO, filtroEstado);
  }

  async function cargarListado() {
    cargandoLista = true;
    errorRed = '';

    const { data, error } = await supabase
      .from('suscripciones')
      .select('*')
      .order('id', { ascending: true });

    if (error) {
      if (error.code === '401' || error.message.includes('JWT')) {
        await invalidarSesionVencida();
      } else {
        errorRed = 'No se pudieron cargar las suscripciones.';
      }
    } else {
      suscripciones = (data as Suscripcion[]) || [];
    }
    cargandoLista = false;
  }
</script>

<header class="top-bar">
  <h1>GYM &amp; WELLNESS PRO</h1>
  <nav aria-label="Navegación principal">
    <a href="#/suscripciones" class:activo={rutaHash.startsWith('#/suscripciones') || rutaHash === '#/'}>
      Suscripciones
    </a>
    <a href="#/registro" class:activo={rutaHash === '#/registro'}>
      Registro y Acceso
    </a>
    <a href="#/privacidad" class:activo={rutaHash === '#/privacidad'}>
      Privacidad
    </a>
  </nav>
</header>

<main>
  {#if sesionState.aviso}
    <p role="alert" class="banner-alerta">{sesionState.aviso}</p>
  {:else if !sesionState.cargando && !sesionState.autenticado}
    <p role="status" class="banner-info">
      Sin sesión activa. Inicia sesión en la pestaña <a href="#/registro">Registro y Acceso</a>.
    </p>
  {/if}

  {#if errorRed}
    <p role="alert" class="banner-alerta">{errorRed}</p>
  {/if}

  {#if rutaHash === '#/registro'}
    <Formulario alRegistrar={cargarListado} />
  {:else if rutaHash === '#/privacidad'}
    <AvisoPrivacidad />
  {:else if idDetalle !== null}
    <DetalleSuscripcion suscripcion={suscripcionActual} alActualizar={cargarListado} />
  {:else}
    <section class="listado-card" aria-labelledby="titulo-listado">
      <div class="cabecera-listado">
        <h2 id="titulo-listado">Listado de Suscripciones</h2>
        <div>
          <label for="filtro-estado">Filtrar estado: </label>
          <select id="filtro-estado" value={filtroEstado} onchange={manejarCambioFiltro}>
            <option value="Todos">Todos</option>
            <option value="Activa">Activa</option>
            <option value="Pendiente">Pendiente</option>
            <option value="Vencida">Vencida</option>
          </select>
        </div>
      </div>

      {#if cargandoLista}
        <p role="status">Cargando suscripciones...</p>
      {:else}
        <ul class="lista-suscripciones">
          {#each suscripcionesFiltradas as s}
            <li>
              <a href="#/suscripciones/{s.id}" class="tarjeta-item">
                <strong>Suscripción #{s.id}</strong>
                <span>Estado: <strong>{s.estado}</strong></span>
                <span>Vence: {s.fin}</span>
              </a>
            </li>
          {:else}
            <li>
              <p>
                {suscripciones.length === 0
                  ? 'Aún no hay suscripciones registradas. Crea una desde Registro y Acceso.'
                  : 'Ninguna suscripción coincide con el filtro seleccionado.'}
              </p>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {/if}
</main>

<style>
  .top-bar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding-bottom: 1rem;
    margin-bottom: 1.5rem;
    border-bottom: 1px solid #374151;
  }
  .top-bar h1 {
    margin: 0;
    font-size: 1.5rem;
  }
  nav {
    display: flex;
    gap: 0.75rem;
  }
  nav a {
    padding: 0.5rem 0.9rem;
    border-radius: 6px;
    text-decoration: none;
    color: #e5e7eb;
    background: #1f2937;
    font-weight: bold;
  }
  nav a.activo {
    background: #7c3aed;
    color: #ffffff;
  }
  .banner-alerta {
    background: #7f1d1d;
    color: #fecaca;
    padding: 0.75rem 1rem;
    border-radius: 6px;
    font-weight: bold;
    margin-bottom: 1rem;
  }
  .banner-info {
    background: #1e293b;
    color: #e2e8f0;
    padding: 0.75rem 1rem;
    border-radius: 6px;
    margin-bottom: 1rem;
  }
  .banner-info a {
    color: #c4b5fd;
    text-decoration: underline;
  }
  .listado-card {
    background: #1e1e1e;
    padding: 1.5rem;
    border-radius: 8px;
    border: 1px solid #374151;
  }
  .cabecera-listado {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1rem;
  }
  .cabecera-listado select {
    padding: 0.45rem;
    background: #2a2a2a;
    color: #fff;
    border: 1px solid #4b5563;
    border-radius: 4px;
  }
  .lista-suscripciones {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 0.75rem;
  }
  .tarjeta-item {
    display: flex;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
    padding: 1rem;
    border: 1px solid #4b5563;
    border-radius: 6px;
    text-decoration: none;
    color: #f3f4f6;
    background: #262626;
  }
  .tarjeta-item:hover {
    border-color: #8b5cf6;
  }
</style>