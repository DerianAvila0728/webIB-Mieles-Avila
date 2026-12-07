<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from './lib/supabase';
  import { sesionState, verificarSesion } from './lib/sesion.svelte';
  import { recibirCupon } from './cupon';
  import OnboardingFitia from './componentes/OnboardingFitia.svelte';
  import CatalogoEjercicios from './componentes/CatalogoEjercicios.svelte';
  import DetalleSuscripcion from './componentes/DetalleSuscripcion.svelte';
  import AvisoPrivacidad from './componentes/AvisoPrivacidad.svelte';
  import type { Plan, Suscripcion } from './tipos';

  interface UsuarioInfo {
    id: number;
    nombre?: string;
    email?: string;
  }

  let rutaHash = $state(window.location.hash || '#/suscripciones');
  let suscripciones = $state<Suscripcion[]>([]);
  let usuariosMapa = $state<Record<number, UsuarioInfo>>({});
  let planes = $state<Plan[]>([]);
  let filtroEstado = $state('Todos');
  let busquedaCliente = $state('');
  let cargandoLista = $state(true);
  let cargandoPlanes = $state(true);
  let errorRed = $state('');
  let avisoSync = $state('');
  let pendientesGlobales = $state(0);
  let cupon = $state(recibirCupon());

  let idDetalle = $derived.by(() => {
    const match = rutaHash.match(/^#\/suscripciones\/(\d+)$/);
    return match ? Number(match[1]) : null;
  });

  let suscripcionActual = $derived(
    idDetalle !== null ? suscripciones.find((s) => s.id === idDetalle) : undefined
  );

  let resumen = $derived({
    total: suscripciones.length,
    activas: suscripciones.filter((s) => s.estado === 'Activa').length,
    pagadas: suscripciones.filter((s) => s.estado === 'Pagada').length,
    pendientes: suscripciones.filter((s) => s.estado === 'Pendiente').length,
    vencidas: suscripciones.filter((s) => s.estado === 'Vencida').length,
  });

  function obtenerNombreCliente(sub: Suscripcion): string {
    try {
      const raw = localStorage.getItem('gym.clientes_suscripciones');
      if (raw) {
        const cache = JSON.parse(raw);
        if (cache[String(sub.id)]?.nombre) {
          return cache[String(sub.id)].nombre;
        }
      }
    } catch {
      // Ignora error de parseo
    }
    const u = usuariosMapa[sub.usuario_id];
    if (u?.nombre) return u.nombre;
    if (u?.email) return u.email.split('@')[0];
    return `Cliente #${sub.usuario_id}`;
  }

  let suscripcionesFiltradas = $derived(
    suscripciones.filter((s) => {
      const coincideEstado = filtroEstado === 'Todos' || s.estado === filtroEstado;
      const q = busquedaCliente.trim().toLowerCase();
      if (!q) return coincideEstado;

      const nombreTitular = obtenerNombreCliente(s).toLowerCase();
      const coincideTexto =
        nombreTitular.includes(q) ||
        String(s.id).includes(q) ||
        `#${s.id}`.includes(q);

      return coincideEstado && coincideTexto;
    })
  );

  async function cargarListado() {
    cargandoLista = true;
    errorRed = '';
    try {
      const [resSubs, resUsuarios] = await Promise.all([
        supabase.from('suscripciones').select('*').order('id', { ascending: false }),
        supabase.from('usuarios').select('id, nombre, email'),
      ]);

      if (resSubs.error) throw resSubs.error;
      suscripciones = (resSubs.data as Suscripcion[]) ?? [];

      if (resUsuarios.data) {
        const mapa: Record<number, UsuarioInfo> = {};
        for (const u of resUsuarios.data as UsuarioInfo[]) {
          mapa[u.id] = u;
        }
        usuariosMapa = mapa;
      }
    } catch {
      errorRed = 'No se pudo actualizar el listado en vivo. Mostrando datos disponibles.';
    } finally {
      cargandoLista = false;
    }
  }

  async function cargarPlanes() {
    cargandoPlanes = true;
    try {
      const { data } = await supabase.from('planes').select('*').order('id', { ascending: true });
      planes = (data as Plan[]) ?? [];
    } catch {
      planes = [];
    } finally {
      cargandoPlanes = false;
    }
  }

  async function alCerrarSesion() {
    try {
      await supabase.auth.signOut();
      await verificarSesion();
    } catch {
      // Ignora si no hay sesión activa
    }
    window.location.hash = '#/registro';
  }

  function seleccionarFiltroRapido(estado: string) {
    filtroEstado = estado;
  }

  function manejarCambioFiltro(e: Event) {
    filtroEstado = (e.target as HTMLSelectElement).value;
  }

  onMount(() => {
    const onHash = () => {
      rutaHash = window.location.hash || '#/suscripciones';
    };
    window.addEventListener('hashchange', onHash);

    verificarSesion();
    cargarListado();
    cargarPlanes();

    return () => window.removeEventListener('hashchange', onHash);
  });
</script>

<header class="topbar">
  <div class="marca">
    <div class="logo-box" aria-hidden="true">
      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
        <path d="M6.5 6.5h11M6.5 17.5h11M4 9v6M20 9v6M2 10.5v3M22 10.5v3M12 6.5v11" stroke-linecap="round" />
      </svg>
    </div>
    <div>
      <span class="marca-titulo">GYM &amp; WELLNESS PRO</span>
      <span class="marca-sub">Fitness · Nutrición · Gestión</span>
    </div>
  </div>

  <nav aria-label="Navegación principal">
    <a href="#/suscripciones" class:activo={rutaHash.startsWith('#/suscripciones') || rutaHash === '#/'}>
      Suscripciones
    </a>
    <a href="#/ejercicios" class:activo={rutaHash === '#/ejercicios'}>
      Ejercicios
    </a>
    <a href="#/planes" class:activo={rutaHash === '#/planes'}>
      Planes
    </a>
    <a href="#/registro" class:activo={rutaHash === '#/registro'}>
      {sesionState.autenticado ? 'Registro y Acceso' : 'Iniciar Sesión / Registro'}
    </a>
    <a href="#/privacidad" class:activo={rutaHash === '#/privacidad'}>
      Privacidad
    </a>
  </nav>

  <div class="sesion-box">
    {#if sesionState.autenticado}
      <span class="correo-activo" title={sesionState.correo || ''}>
        {sesionState.correo || 'Sesión activa'}
      </span>
      <button type="button" class="btn-cerrar-sesion" onclick={alCerrarSesion}>
        Cerrar sesión
      </button>
    {:else}
      <a href="#/registro" class="btn-login-top">Iniciar sesión</a>
    {/if}
  </div>
</header>

{#if pendientesGlobales > 0}
  <p class="banner banner-ambar">
    Modo sin conexión: tienes {pendientesGlobales} operación(es) con estado «Pendiente» guardadas localmente.
  </p>
{/if}

{#if avisoSync}
  <p class="banner banner-verde">{avisoSync}</p>
{/if}

{#if sesionState.aviso}
  <p class="banner banner-info">{sesionState.aviso}</p>
{:else if !sesionState.cargando && !sesionState.autenticado}
  <p class="banner banner-info">
    Bienvenido al portal del gimnasio. Haz clic en <strong>Iniciar sesión</strong> o ve a <strong>Registro y Acceso</strong> para gestionar suscripciones.
  </p>
{/if}

{#if errorRed}
  <p class="banner banner-rojo">{errorRed}</p>
{/if}

{#if rutaHash === '#/registro'}
  <OnboardingFitia
    {planes}
    alCompletar={async () => {
      await cargarListado();
      window.location.hash = '#/suscripciones';
    }}
  />
{:else if rutaHash === '#/ejercicios'}
  <CatalogoEjercicios />
{:else if rutaHash === '#/privacidad'}
  <AvisoPrivacidad />
{:else if rutaHash === '#/planes'}
  <section class="panel-principal">
    <div class="cabecera-seccion">
      <div>
        <span class="eyebrow">MEMBRESÍAS FLEXIBLES</span>
        <h2>Planes de Entrenamiento y Bienestar</h2>
        <p class="desc-seccion">Elige el nivel de acceso que mejor impulse tus objetivos físicos.</p>
      </div>
    </div>

    {#if cargandoPlanes}
      <p role="status" class="estado-vacio">Cargando catálogo de planes...</p>
    {:else if planes.length === 0}
      <p class="estado-vacio">No hay planes configurados en este momento.</p>
    {:else}
      <div class="grid-planes">
        {#each planes as plan, i}
          <article class="tarjeta-plan" class:destacado={i === 1}>
            <div class="plan-top">
              <span class="plan-tag">
                {plan.id === 1 ? 'ESENCIAL' : plan.id === 2 ? 'MÁS ELEGIDO' : 'ALL-ACCESS'}
              </span>
              <h3>{plan.id === 1 ? 'Plan Básico Mensual' : plan.id === 2 ? 'Plan Pro Trimestral' : `Plan VIP #${plan.id}`}</h3>
              <p class="precio-plan">${plan.precio}<span> / {plan.dias} días</span></p>
            </div>
            <ul class="beneficios-plan">
              <li>Acceso completo a sala de fuerza, peso libre y cardio</li>
              <li>Biblioteca interactiva de ejercicios con temporizador</li>
              <li>Check-in digital instantáneo incluso sin señal Wi-Fi</li>
              <li>Asistente con IA para diseño de rutina personalizada</li>
              {#if plan.id >= 2}
                <li>Evaluación física periódica y prioridad en clases</li>
              {/if}
            </ul>
            <a href="#/registro" class="btn-plan" class:btn-plan-destacado={i === 1}>
              Comenzar con este plan →
            </a>
          </article>
        {/each}
      </div>
    {/if}
  </section>
{:else if idDetalle !== null}
  <DetalleSuscripcion suscripcion={suscripcionActual} {cupon} alActualizar={cargarListado} />
{:else}
  <section class="hero-card">
    <div class="hero-texto">
      <span class="eyebrow">PANEL DE CONTROL · ENTRENAMIENTO Y CLIENTES</span>
      <h1>Gestiona membresías, rutinas y cobros en un solo lugar</h1>
      <p>
        Crea suscripciones con Inteligencia Artificial, explora nuestra guía técnica de ejercicios por grupo muscular y controla ingresos sin depender de la señal.
      </p>
      <div class="hero-acciones">
        <a href="#/registro" class="btn-hero-primario">+ Nueva Suscripción con IA</a>
        <a href="#/ejercicios" class="btn-hero-secundario">Explorar Ejercicios</a>
        <a href="#/planes" class="btn-hero-secundario">Ver planes</a>
      </div>
    </div>

    <div class="hero-badge-card">
      <span class="hero-big-num">{resumen.activas + resumen.pagadas}</span>
      <span class="hero-big-lbl">Membresías Vigentes</span>
    </div>
  </section>

  <section class="kpis-grid" aria-label="Resumen de suscripciones">
    <button type="button" class="kpi-card" class:kpi-seleccionado={filtroEstado === 'Todos'} onclick={() => seleccionarFiltroRapido('Todos')}>
      <span class="kpi-label">Total</span>
      <strong class="kpi-valor">{resumen.total}</strong>
    </button>
    <button type="button" class="kpi-card" class:kpi-seleccionado={filtroEstado === 'Activa'} onclick={() => seleccionarFiltroRapido('Activa')}>
      <span class="kpi-label">Activas</span>
      <strong class="kpi-valor kpi-verde">{resumen.activas}</strong>
    </button>
    <button type="button" class="kpi-card" class:kpi-seleccionado={filtroEstado === 'Pagada'} onclick={() => seleccionarFiltroRapido('Pagada')}>
      <span class="kpi-label">Pagadas</span>
      <strong class="kpi-valor kpi-azul">{resumen.pagadas}</strong>
    </button>
    <button type="button" class="kpi-card" class:kpi-seleccionado={filtroEstado === 'Pendiente'} onclick={() => seleccionarFiltroRapido('Pendiente')}>
      <span class="kpi-label">Pendientes</span>
      <strong class="kpi-valor kpi-ambar">{resumen.pendientes}</strong>
    </button>
    <button type="button" class="kpi-card" class:kpi-seleccionado={filtroEstado === 'Vencida'} onclick={() => seleccionarFiltroRapido('Vencida')}>
      <span class="kpi-label">Vencidas</span>
      <strong class="kpi-valor kpi-rojo">{resumen.vencidas}</strong>
    </button>
  </section>

  <section class="panel-principal" aria-labelledby="titulo-listado">
    <div class="cabecera-seccion">
      <div>
        <span class="eyebrow">DIRECTORIO EN VIVO</span>
        <h2 id="titulo-listado">Listado de Suscripciones</h2>
        <p class="desc-seccion">Busca por nombre o apellido del cliente, o haz clic para cobrar y registrar asistencias.</p>
      </div>

      <div class="controles-listado">
        <div class="caja-busqueda">
          <label for="buscar-cliente">Buscar cliente:</label>
          <input
            id="buscar-cliente"
            type="search"
            placeholder="Nombre, apellido o #ID..."
            bind:value={busquedaCliente}
          />
        </div>

        <div class="caja-filtro">
          <label for="filtro-estado">Estado:</label>
          <select id="filtro-estado" value={filtroEstado} onchange={manejarCambioFiltro}>
            <option value="Todos">Todos ({resumen.total})</option>
            <option value="Activa">Activa ({resumen.activas})</option>
            <option value="Pagada">Pagada ({resumen.pagadas})</option>
            <option value="Pendiente">Pendiente ({resumen.pendientes})</option>
            <option value="Vencida">Vencida ({resumen.vencidas})</option>
          </select>
        </div>
      </div>
    </div>

    {#if cargandoLista}
      <p role="status" class="estado-vacio">Cargando suscripciones...</p>
    {:else}
      <ul class="lista-suscripciones">
        {#each suscripcionesFiltradas as s}
          {@const clienteNombre = obtenerNombreCliente(s)}
          <li>
            <a href="#/suscripciones/{s.id}" class="tarjeta-item">
              <div class="info-izq">
                <div class="avatar-sub" aria-hidden="true">#{s.id}</div>
                <div>
                  <span class="id-sub">{clienteNombre} <small class="tag-num">· Suscripción #{s.id}</small></span>
                  <span class="fecha-sub">Plan #{s.plan_id} · Vence el {s.fin}</span>
                </div>
              </div>
              <div class="info-der">
                <span class="pill-estado estado-{s.estado.toLowerCase()}">{s.estado}</span>
                <span class="flecha">Gestionar →</span>
              </div>
            </a>
          </li>
        {:else}
          <li class="estado-vacio">
            <p>
              {suscripciones.length === 0
                ? 'Aún no hay suscripciones registradas. Crea una desde Registro y Acceso.'
                : 'Ninguna suscripción coincide con el cliente o filtro buscado.'}
            </p>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{/if}

<style>
  .topbar {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding: 0.9rem 1.35rem;
    margin-bottom: 1.5rem;
    border-radius: 18px;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    backdrop-filter: blur(12px);
  }
  .marca {
    display: flex;
    align-items: center;
    gap: 0.75rem;
  }
  .logo-box {
    width: 42px;
    height: 42px;
    border-radius: 12px;
    background: linear-gradient(135deg, #7c3aed, #10b981);
    display: grid;
    place-items: center;
    color: #fff;
  }
  .marca-titulo {
    display: block;
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-weight: 800;
    font-size: 1rem;
    color: #fff;
  }
  .marca-sub {
    display: block;
    font-size: 0.75rem;
    color: var(--text-secondary);
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0.35rem;
  }
  nav a {
    padding: 0.45rem 0.85rem;
    border-radius: 10px;
    text-decoration: none;
    color: #cbd5e1;
    font-size: 0.86rem;
    font-weight: 600;
    transition: background 0.15s ease;
  }
  nav a:hover {
    background: rgba(255, 255, 255, 0.08);
  }
  nav a.activo {
    background: rgba(124, 58, 237, 0.28);
    color: #e9d5ff;
    border: 1px solid rgba(139, 92, 246, 0.45);
  }
  .sesion-box {
    display: flex;
    align-items: center;
    gap: 0.6rem;
  }
  .correo-activo {
    font-size: 0.78rem;
    color: #a7f3d0;
    background: rgba(16, 185, 129, 0.14);
    border: 1px solid rgba(16, 185, 129, 0.35);
    padding: 0.3rem 0.7rem;
    border-radius: 999px;
    max-width: 185px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .btn-cerrar-sesion {
    padding: 0.42rem 0.8rem;
    border-radius: 9px;
    border: 1px solid rgba(239, 68, 68, 0.45);
    background: rgba(239, 68, 68, 0.16);
    color: #fca5a5;
    font-family: inherit;
    font-size: 0.8rem;
    font-weight: 700;
    cursor: pointer;
    transition: background 0.15s ease;
  }
  .btn-cerrar-sesion:hover {
    background: rgba(239, 68, 68, 0.3);
  }
  .btn-login-top {
    padding: 0.45rem 0.9rem;
    border-radius: 9px;
    background: linear-gradient(135deg, #10b981, #059669);
    color: #022c22;
    text-decoration: none;
    font-size: 0.82rem;
    font-weight: 800;
  }
  .banner {
    padding: 0.75rem 1.1rem;
    border-radius: 12px;
    font-size: 0.86rem;
    margin: 0 0 1rem;
  }
  .banner-info {
    background: rgba(59, 130, 246, 0.14);
    border: 1px solid rgba(59, 130, 246, 0.35);
    color: #bfdbfe;
  }
  .banner-ambar {
    background: rgba(245, 158, 11, 0.16);
    border: 1px solid rgba(245, 158, 11, 0.4);
    color: #fde68a;
  }
  .banner-verde {
    background: rgba(16, 185, 129, 0.16);
    border: 1px solid rgba(16, 185, 129, 0.4);
    color: #a7f3d0;
  }
  .banner-rojo {
    background: rgba(239, 68, 68, 0.16);
    border: 1px solid rgba(239, 68, 68, 0.4);
    color: #fecaca;
  }
  .hero-card {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 1.5rem;
    padding: 2rem;
    border-radius: 22px;
    background: linear-gradient(135deg, rgba(124, 58, 237, 0.2), rgba(16, 185, 129, 0.1));
    border: 1px solid rgba(139, 92, 246, 0.35);
    margin-bottom: 1.5rem;
  }
  .hero-texto {
    max-width: 680px;
  }
  .eyebrow {
    display: inline-block;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #34d399;
    margin-bottom: 0.3rem;
  }
  .hero-card h1 {
    margin: 0 0 0.5rem;
    font-size: 1.85rem;
  }
  .hero-card p {
    margin: 0 0 1.25rem;
    color: #cbd5e1;
    font-size: 0.94rem;
  }
  .hero-acciones {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem;
  }
  .btn-hero-primario {
    padding: 0.7rem 1.2rem;
    border-radius: 11px;
    background: linear-gradient(135deg, #10b981, #059669);
    color: #022c22;
    font-weight: 800;
    text-decoration: none;
    font-size: 0.9rem;
  }
  .btn-hero-secundario {
    padding: 0.7rem 1.1rem;
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid var(--border-subtle);
    color: #fff;
    font-weight: 600;
    text-decoration: none;
    font-size: 0.9rem;
  }
  .hero-badge-card {
    background: rgba(14, 14, 22, 0.85);
    border: 1px solid rgba(16, 185, 129, 0.4);
    padding: 1.25rem 1.75rem;
    border-radius: 18px;
    text-align: center;
  }
  .hero-big-num {
    display: block;
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-size: 2.3rem;
    font-weight: 800;
    color: #6ee7b7;
  }
  .hero-big-lbl {
    font-size: 0.8rem;
    color: var(--text-secondary);
  }
  .kpis-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 0.85rem;
    margin-bottom: 1.5rem;
  }
  .kpi-card {
    text-align: left;
    font-family: inherit;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: 16px;
    padding: 1rem 1.2rem;
    cursor: pointer;
    transition: border-color 0.15s ease;
  }
  .kpi-card.kpi-seleccionado {
    border-color: #8b5cf6;
    background: rgba(124, 58, 237, 0.14);
  }
  .kpi-label {
    display: block;
    font-size: 0.78rem;
    color: var(--text-secondary);
  }
  .kpi-valor {
    font-size: 1.55rem;
    color: #fff;
  }
  .kpi-verde { color: #34d399; }
  .kpi-azul { color: #60a5fa; }
  .kpi-ambar { color: #fbbf24; }
  .kpi-rojo { color: #f87171; }
  .panel-principal {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: 20px;
    padding: 1.65rem;
  }
  .cabecera-seccion {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem;
    margin-bottom: 1.35rem;
  }
  .cabecera-seccion h2 {
    margin: 0;
    font-size: 1.4rem;
  }
  .desc-seccion {
    margin: 0.25rem 0 0;
    color: var(--text-secondary);
    font-size: 0.88rem;
  }
  .controles-listado {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    align-items: flex-end;
  }
  .caja-busqueda,
  .caja-filtro {
    display: grid;
    gap: 0.3rem;
  }
  .caja-busqueda label,
  .caja-filtro label {
    font-size: 0.76rem;
    font-weight: 700;
    color: var(--text-secondary);
  }
  .caja-busqueda input,
  .caja-filtro select {
    padding: 0.55rem 0.9rem;
    border-radius: 10px;
    background: var(--bg-elevated);
    border: 1px solid rgba(255, 255, 255, 0.14);
    color: #fff;
    font-family: inherit;
    font-size: 0.88rem;
  }
  .caja-busqueda input {
    min-width: 230px;
  }
  .lista-suscripciones {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 0.7rem;
  }
  .tarjeta-item {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding: 1rem 1.25rem;
    border-radius: 14px;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    text-decoration: none;
    color: inherit;
    transition: border-color 0.15s ease, transform 0.15s ease;
  }
  .tarjeta-item:hover {
    border-color: rgba(139, 92, 246, 0.5);
    transform: translateY(-1px);
  }
  .info-izq {
    display: flex;
    align-items: center;
    gap: 0.9rem;
  }
  .avatar-sub {
    width: 42px;
    height: 42px;
    border-radius: 11px;
    background: rgba(124, 58, 237, 0.22);
    color: #ddd6fe;
    font-weight: 800;
    font-size: 0.85rem;
    display: grid;
    place-items: center;
  }
  .id-sub {
    display: block;
    font-weight: 700;
    font-size: 1rem;
    color: #fff;
  }
  .tag-num {
    font-weight: 500;
    color: #a78bfa;
    font-size: 0.84rem;
  }
  .fecha-sub {
    display: block;
    font-size: 0.82rem;
    color: var(--text-secondary);
  }
  .info-der {
    display: flex;
    align-items: center;
    gap: 0.85rem;
  }
  .pill-estado {
    font-size: 0.76rem;
    font-weight: 800;
    padding: 0.28rem 0.75rem;
    border-radius: 999px;
  }
  .estado-activa,
  .estado-pagada {
    background: rgba(16, 185, 129, 0.2);
    color: #6ee7b7;
  }
  .estado-pendiente {
    background: rgba(245, 158, 11, 0.2);
    color: #fcd34d;
  }
  .estado-vencida {
    background: rgba(239, 68, 68, 0.2);
    color: #fca5a5;
  }
  .flecha {
    font-size: 0.84rem;
    font-weight: 700;
    color: #c4b5fd;
  }
  .estado-vacio {
    text-align: center;
    color: var(--text-secondary);
    padding: 1.5rem;
  }
  .grid-planes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
    gap: 1.15rem;
  }
  .tarjeta-plan {
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: 18px;
    padding: 1.5rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 1.25rem;
  }
  .tarjeta-plan.destacado {
    border-color: #8b5cf6;
    background: linear-gradient(180deg, rgba(124, 58, 237, 0.16), var(--bg-elevated));
  }
  .plan-tag {
    font-size: 0.7rem;
    font-weight: 800;
    color: #34d399;
    letter-spacing: 0.08em;
  }
  .tarjeta-plan h3 {
    margin: 0.3rem 0;
    font-size: 1.2rem;
  }
  .precio-plan {
    font-size: 1.75rem;
    font-weight: 800;
    color: #fff;
    margin: 0.25rem 0 0;
  }
  .precio-plan span {
    font-size: 0.85rem;
    font-weight: 500;
    color: var(--text-secondary);
  }
  .beneficios-plan {
    margin: 0;
    padding-left: 1.15rem;
    display: grid;
    gap: 0.45rem;
    font-size: 0.85rem;
    color: #cbd5e1;
  }
  .btn-plan {
    display: block;
    text-align: center;
    padding: 0.72rem 1rem;
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.08);
    color: #fff;
    text-decoration: none;
    font-weight: 700;
    font-size: 0.88rem;
  }
  .btn-plan-destacado {
    background: linear-gradient(135deg, #10b981, #059669);
    color: #022c22;
  }
</style>