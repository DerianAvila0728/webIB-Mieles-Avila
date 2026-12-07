<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from './lib/supabase';
  import { sesionState, verificarSesion, invalidarSesionVencida } from './lib/sesion.svelte';
  import { sincronizarColaAsistencias, listarAsistenciasPendientes } from './lib/colaOffline';
  import { recibirCupon, type CuponActivo } from './cupon';
  import type { Suscripcion, Plan } from './tipos';
  import DetalleSuscripcion from './componentes/DetalleSuscripcion.svelte';
  import AvisoPrivacidad from './componentes/AvisoPrivacidad.svelte';
  import CatalogoEjercicios from './componentes/CatalogoEjercicios.svelte';
  import OnboardingFitia from './componentes/OnboardingFitia.svelte';

  let suscripciones = $state<Suscripcion[]>([]);
  let planes = $state<Plan[]>([]);
  let cargandoLista = $state(true);
  let cargandoPlanes = $state(false);
  let errorRed = $state('');
  let avisoSync = $state('');
  let pendientesGlobales = $state(0);
  let enLinea = $state(navigator.onLine);
  let rutaHash = $state(window.location.hash || '#/ejercicios');
  let cupon = $state<CuponActivo | null>(null);
  let mostrarOnboarding = $state(true);

  let filtroEstado = $state('Todos');
  const CLAVE_FILTRO = 'gym.filtro';

  let suscripcionesFiltradas = $derived(
    filtroEstado === 'Todos'
      ? suscripciones
      : suscripciones.filter((s) => s.estado === filtroEstado)
  );

  let resumen = $derived({
    total: suscripciones.length,
    activas: suscripciones.filter((s) => s.estado === 'Activa').length,
    pagadas: suscripciones.filter((s) => s.estado === 'Pagada').length,
    pendientes: suscripciones.filter((s) => s.estado === 'Pendiente').length,
    vencidas: suscripciones.filter((s) => s.estado === 'Vencida').length,
  });

  let idDetalle = $derived.by(() => {
    const match = rutaHash.match(/^#\/suscripciones\/(\d+)$/);
    return match ? Number(match[1]) : null;
  });

  let suscripcionActual = $derived(
    idDetalle !== null ? suscripciones.find((s) => s.id === idDetalle) ?? null : null
  );

  async function ejecutarSincronizacion() {
    const pendientes = await listarAsistenciasPendientes();
    pendientesGlobales = pendientes.filter((p) => p.estadoSync === 'Pendiente').length;

    if (!navigator.onLine || pendientesGlobales === 0) return;

    const res = await sincronizarColaAsistencias();
    const restantes = await listarAsistenciasPendientes();
    pendientesGlobales = restantes.filter((p) => p.estadoSync === 'Pendiente').length;

    if (res.sincronizadas > 0 || res.conflictos > 0) {
      avisoSync = `Sincronización completada: ${res.sincronizadas} asistencia(s) subida(s), ${res.conflictos} conflicto(s) detectado(s).`;
      await cargarListado();
    }
  }

  onMount(() => {
    cupon = recibirCupon();

    const yaCompleto = localStorage.getItem('gym.onboarding_completado') === 'true';

    const manejarHash = () => {
      rutaHash = window.location.hash || '#/ejercicios';
    };
    const manejarOnline = () => {
      enLinea = true;
      ejecutarSincronizacion();
    };
    const manejarOffline = () => {
      enLinea = false;
    };

    window.addEventListener('hashchange', manejarHash);
    window.addEventListener('online', manejarOnline);
    window.addEventListener('offline', manejarOffline);

    const intervalo = setInterval(() => {
      ejecutarSincronizacion();
    }, 10000);

    (async () => {
      const filtroGuardado = localStorage.getItem(CLAVE_FILTRO);
      if (filtroGuardado && ['Todos', 'Activa', 'Pendiente', 'Pagada', 'Vencida'].includes(filtroGuardado)) {
        filtroEstado = filtroGuardado;
      }

      await verificarSesion();
      if (sesionState.autenticado && yaCompleto) {
        mostrarOnboarding = false;
      }
      await Promise.all([cargarListado(), cargarPlanes(), ejecutarSincronizacion()]);
    })();

    return () => {
      window.removeEventListener('hashchange', manejarHash);
      window.removeEventListener('online', manejarOnline);
      window.removeEventListener('offline', manejarOffline);
      clearInterval(intervalo);
    };
  });

  async function finalizarOnboarding() {
    mostrarOnboarding = false;
    window.location.hash = '#/ejercicios';
    rutaHash = '#/ejercicios';
    await cargarListado();
  }

  function abrirEvaluacionInicial() {
    mostrarOnboarding = true;
  }

  async function cerrarSesionYCambiarCuenta() {
    await supabase.auth.signOut();
    localStorage.removeItem('gym.onboarding_completado');
    await verificarSesion();
    suscripciones = [];
    mostrarOnboarding = true;
  }

  function manejarCambioFiltro(event: Event) {
    const select = event.target as HTMLSelectElement;
    filtroEstado = select.value;
    localStorage.setItem(CLAVE_FILTRO, filtroEstado);
  }

  function seleccionarFiltroRapido(estado: string) {
    filtroEstado = estado;
    localStorage.setItem(CLAVE_FILTRO, estado);
  }

  async function cargarPlanes() {
    cargandoPlanes = true;
    const { data } = await supabase.from('planes').select('*').order('id', { ascending: true });
    planes = (data as Plan[]) || [];
    cargandoPlanes = false;
  }

  async function cargarListado() {
    cargandoLista = true;
    errorRed = '';
    cupon = recibirCupon();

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

{#if mostrarOnboarding}
  <OnboardingFitia {planes} alCompletar={finalizarOnboarding} />
{:else}
  <header class="top-bar">
    <a href="#/ejercicios" class="marca">
      <div class="logo-icono" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3">
          <path d="M6.5 6.5h11M6.5 17.5h11M4 9v6M20 9v6M2 10.5v3M22 10.5v3M12 6.5v11" stroke-linecap="round"/>
        </svg>
      </div>
      <div>
        <h1>GYM &amp; WELLNESS <span class="badge-pro">PRO</span></h1>
        <p class="subtitulo-marca">Entrenamiento Inteligente · Membresías y Rendimiento</p>
      </div>
    </a>

    <div class="derecha-header">
      <button type="button" class="btn-rehacer-test" onclick={abrirEvaluacionInicial}>
        ★ Test Nivel IA
      </button>

      <span class="indicador-red" class:offline={!enLinea} role="status">
        <span class="punto"></span>
        {enLinea ? 'En línea' : 'Sin conexión'}
      </span>

      <nav aria-label="Navegación principal">
        <a href="#/ejercicios" class:activo={rutaHash === '#/ejercicios'}>
          Ejercicios
        </a>
        <a href="#/suscripciones" class:activo={rutaHash.startsWith('#/suscripciones') || rutaHash === '#/'}>
          Suscripciones
        </a>
        <a href="#/planes" class:activo={rutaHash === '#/planes'}>
          Planes
        </a>
        <a href="#/privacidad" class:activo={rutaHash === '#/privacidad'}>
          Privacidad
        </a>
      </nav>

      <!-- Apartado de Cuenta en la parte superior -->
      <div class="cuenta-top">
        {#if sesionState.autenticado}
          <span class="correo-usuario" title={sesionState.usuario?.email}>
            {sesionState.usuario?.email}
          </span>
          <button type="button" class="btn-cerrar-sesion" onclick={cerrarSesionYCambiarCuenta}>
            Cerrar sesión / Cambiar cuenta
          </button>
        {:else}
          <button type="button" class="btn-iniciar-top" onclick={abrirEvaluacionInicial}>
            Iniciar sesión
          </button>
        {/if}
      </div>
    </div>
  </header>

  <main>
    {#if cupon}
      <div class="banner-cupon" data-cupon={cupon.codigo}>
        <span class="etiqueta-promo">BENEFICIO EXCLUSIVO</span>
        <p>
          Llegó por nuestra publicación: tiene el cupón <strong>{cupon.codigo}</strong>, 10% menos en su primer pago.
        </p>
      </div>
    {/if}

    {#if pendientesGlobales > 0}
      <p role="status" class="banner-pendiente">
        Modo sin conexión: tienes <strong>{pendientesGlobales}</strong> operación(es) con estado «Pendiente» guardadas localmente.
      </p>
    {/if}

    {#if avisoSync}
      <p role="status" class="banner-sync">{avisoSync}</p>
    {/if}

    {#if sesionState.aviso}
      <p role="alert" class="banner-alerta">{sesionState.aviso}</p>
    {/if}

    {#if errorRed}
      <p role="alert" class="banner-alerta">{errorRed}</p>
    {/if}

    {#if rutaHash === '#/ejercicios'}
      <CatalogoEjercicios />
    {:else if rutaHash === '#/privacidad'}
      <AvisoPrivacidad />
    {:else if rutaHash === '#/planes'}
      <section class="panel-principal" aria-labelledby="titulo-planes">
        <div class="cabecera-seccion">
          <div>
            <span class="eyebrow">MEMBRESÍAS FLEXIBLES</span>
            <h2 id="titulo-planes">Planes de Entrenamiento y Bienestar</h2>
            <p class="desc-seccion">Elige el nivel de acceso que mejor impulse tus objetivos físicos.</p>
          </div>
          <button type="button" class="btn-hero-primario" onclick={abrirEvaluacionInicial}>
            Activar Prueba 3 Días Gratis / Plan →
          </button>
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
                  <li>Biblioteca visual de ejercicios con demostración animada</li>
                  <li>Check-in digital instantáneo incluso sin señal Wi-Fi</li>
                  <li>Asistente con IA para diseño de rutina personalizada</li>
                </ul>
                <button
                  type="button"
                  class="btn-plan"
                  class:btn-plan-destacado={i === 1}
                  onclick={abrirEvaluacionInicial}
                >
                  Suscribirme a este plan →
                </button>
              </article>
            {/each}
          </div>
        {/if}
      </section>
    {:else if idDetalle !== null}
      <DetalleSuscripcion suscripcion={suscripcionActual} {cupon} alActualizar={cargarListado} />
    {:else}
      <section class="hero-card" aria-label="Resumen operativo del gimnasio">
        <div class="hero-texto">
          <span class="eyebrow">PANEL DE CONTROL · ENTRENAMIENTO Y SOCIOS</span>
          <h2>Gestiona tus membresías, rutinas y pagos en un solo lugar</h2>
          <p>
            Revisa tu prueba gratuita o membresía activa, explora nuestra guía visual de ejercicios por grupo muscular y paga tus suscripciones en línea.
          </p>
          <div class="hero-acciones">
            <a href="#/ejercicios" class="btn-hero-ejercicios">Ver Mis Ejercicios</a>
            <button type="button" class="btn-hero-primario" onclick={abrirEvaluacionInicial}>
              + Nueva Suscripción / Prueba 3 Días
            </button>
            <a href="#/planes" class="btn-hero-secundario">Ver planes</a>
          </div>
        </div>
        <div class="hero-visual" aria-hidden="true">
          <div class="anillo-energia">
            <span class="numero-destacado">{resumen.activas + resumen.pagadas}</span>
            <span class="texto-destacado">Membresías Vigentes</span>
          </div>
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
            <span class="eyebrow">MIS MEMBRESÍAS</span>
            <h2 id="titulo-listado">Listado de Suscripciones</h2>
            <p class="desc-seccion">Haz clic en cualquier suscripción para pagar en línea, registrar asistencias o ver detalles.</p>
          </div>

          <div class="caja-filtro">
            <label for="filtro-estado">Filtrar estado:</label>
            <select id="filtro-estado" value={filtroEstado} onchange={manejarCambioFiltro}>
              <option value="Todos">Todos ({resumen.total})</option>
              <option value="Activa">Activa ({resumen.activas})</option>
              <option value="Pagada">Pagada ({resumen.pagadas})</option>
              <option value="Pendiente">Pendiente ({resumen.pendientes})</option>
              <option value="Vencida">Vencida ({resumen.vencidas})</option>
            </select>
          </div>
        </div>

        {#if cargandoLista}
          <p role="status" class="estado-vacio">Cargando suscripciones...</p>
        {:else}
          <ul class="lista-suscripciones">
            {#each suscripcionesFiltradas as s}
              <li>
                <a href="#/suscripciones/{s.id}" class="tarjeta-item">
                  <div class="info-izq">
                    <div class="avatar-sub" aria-hidden="true">#{s.id}</div>
                    <div>
                      <span class="id-sub">Suscripción #{s.id}</span>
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
                <p>Aún no tienes suscripciones registradas. Activa tu prueba gratis de 3 días arriba.</p>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    {/if}
  </main>

  <footer class="footer-pro">
    <div>
      <strong>GYM &amp; WELLNESS PRO</strong> · Sistema integral de membresías, biblioteca visual de ejercicios y asistente inteligente.
    </div>
    <div class="footer-links">
      <a href="#/ejercicios">Ejercicios</a>
      <span>·</span>
      <a href="#/suscripciones">Suscripciones</a>
      <span>·</span>
      <a href="#/planes">Planes</a>
      <span>·</span>
      <a href="#/privacidad">Aviso de Privacidad</a>
    </div>
  </footer>
{/if}

<style>
  .top-bar {
    position: sticky;
    top: 0.75rem;
    z-index: 30;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.85rem;
    padding: 0.85rem 1.25rem;
    margin-bottom: 1.5rem;
    background: rgba(14, 14, 20, 0.85);
    backdrop-filter: blur(14px);
    border: 1px solid var(--border-subtle);
    border-radius: 16px;
    box-shadow: 0 12px 35px rgba(0, 0, 0, 0.45);
  }
  .marca {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    text-decoration: none;
  }
  .logo-icono {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: linear-gradient(135deg, #8b5cf6, #4f46e5);
    display: grid;
    place-items: center;
    color: #fff;
  }
  .top-bar h1 {
    margin: 0;
    font-size: 1.18rem;
    font-weight: 800;
    display: flex;
    align-items: center;
    gap: 0.45rem;
  }
  .badge-pro {
    font-size: 0.68rem;
    background: linear-gradient(135deg, rgba(139, 92, 246, 0.3), rgba(16, 185, 129, 0.2));
    color: #ddd6fe;
    border: 1px solid rgba(167, 139, 250, 0.5);
    padding: 0.1rem 0.5rem;
    border-radius: 999px;
  }
  .subtitulo-marca {
    margin: 0.1rem 0 0;
    font-size: 0.76rem;
    color: var(--text-secondary);
  }
  .derecha-header {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem;
  }
  .btn-rehacer-test {
    padding: 0.36rem 0.75rem;
    border-radius: 999px;
    border: 1px solid rgba(16, 185, 129, 0.45);
    background: rgba(16, 185, 129, 0.14);
    color: #6ee7b7;
    font-size: 0.78rem;
    font-weight: 700;
    cursor: pointer;
  }
  .indicador-red {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.76rem;
    font-weight: 600;
    padding: 0.3rem 0.7rem;
    border-radius: 999px;
    background: rgba(16, 185, 129, 0.12);
    color: #6ee7b7;
    border: 1px solid rgba(16, 185, 129, 0.32);
  }
  .indicador-red .punto {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: #10b981;
  }
  .indicador-red.offline {
    background: rgba(245, 158, 11, 0.14);
    color: #fcd34d;
    border-color: rgba(245, 158, 11, 0.35);
  }
  .indicador-red.offline .punto {
    background: #f59e0b;
  }
  nav {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    background: rgba(9, 9, 13, 0.8);
    padding: 0.28rem;
    border-radius: 11px;
    border: 1px solid var(--border-subtle);
  }
  nav a {
    padding: 0.42rem 0.8rem;
    border-radius: 8px;
    text-decoration: none;
    color: var(--text-secondary);
    font-size: 0.86rem;
    font-weight: 600;
  }
  nav a.activo {
    background: linear-gradient(135deg, #7c3aed, #4f46e5);
    color: #ffffff;
  }
  .cuenta-top {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.28rem 0.45rem 0.28rem 0.75rem;
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--border-subtle);
  }
  .correo-usuario {
    font-size: 0.78rem;
    font-weight: 600;
    color: #cbd5e1;
    max-width: 150px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .btn-cerrar-sesion {
    padding: 0.36rem 0.72rem;
    border-radius: 8px;
    border: 1px solid rgba(239, 68, 68, 0.45);
    background: rgba(239, 68, 68, 0.16);
    color: #fecaca;
    font-size: 0.76rem;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
  }
  .btn-cerrar-sesion:hover {
    background: rgba(239, 68, 68, 0.28);
  }
  .btn-iniciar-top {
    padding: 0.36rem 0.75rem;
    border-radius: 8px;
    border: none;
    background: #10b981;
    color: #022c22;
    font-size: 0.78rem;
    font-weight: 800;
    cursor: pointer;
  }
  .eyebrow {
    display: inline-block;
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    color: #a78bfa;
    margin-bottom: 0.3rem;
  }
  .hero-card {
    display: grid;
    grid-template-columns: 1.5fr 0.8fr;
    gap: 1.5rem;
    align-items: center;
    padding: 1.85rem 2rem;
    margin-bottom: 1.35rem;
    border-radius: 18px;
    background: linear-gradient(135deg, rgba(24, 24, 36, 0.95), rgba(15, 15, 24, 0.92));
    border: 1px solid rgba(139, 92, 246, 0.28);
  }
  @media (max-width: 760px) {
    .hero-card {
      grid-template-columns: 1fr;
    }
  }
  .hero-texto h2 {
    margin: 0 0 0.6rem;
    font-size: clamp(1.35rem, 2.5vw, 1.85rem);
  }
  .hero-texto p {
    margin: 0 0 1.25rem;
    color: var(--text-secondary);
  }
  .hero-acciones {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }
  .btn-hero-primario {
    padding: 0.7rem 1.2rem;
    border-radius: 10px;
    border: none;
    background: linear-gradient(135deg, #8b5cf6, #6d28d9);
    color: #fff;
    font-weight: 700;
    font-family: inherit;
    font-size: 0.92rem;
    cursor: pointer;
  }
  .btn-hero-ejercicios {
    padding: 0.7rem 1.15rem;
    border-radius: 10px;
    background: rgba(16, 185, 129, 0.16);
    color: #6ee7b7;
    border: 1px solid rgba(16, 185, 129, 0.42);
    font-weight: 700;
    text-decoration: none;
  }
  .btn-hero-secundario {
    padding: 0.7rem 1.15rem;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.05);
    color: #e2e8f0;
    border: 1px solid var(--border-subtle);
    font-weight: 600;
    text-decoration: none;
  }
  .hero-visual {
    display: grid;
    place-items: center;
  }
  .anillo-energia {
    width: 158px;
    height: 158px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(124, 58, 237, 0.24), rgba(16, 185, 129, 0.08));
    border: 2px solid rgba(167, 139, 250, 0.45);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    text-align: center;
  }
  .numero-destacado {
    font-size: 2.35rem;
    font-weight: 800;
    color: #ffffff;
  }
  .texto-destacado {
    font-size: 0.76rem;
    color: #cbd5e1;
  }
  .banner-cupon {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.75rem;
    background: linear-gradient(90deg, rgba(6, 78, 59, 0.88), rgba(16, 185, 129, 0.2));
    color: #d1fae5;
    border: 1px solid #10b981;
    padding: 0.85rem 1.15rem;
    border-radius: 12px;
    margin-bottom: 1rem;
  }
  .etiqueta-promo {
    background: #10b981;
    color: #022c22;
    font-size: 0.7rem;
    font-weight: 800;
    padding: 0.22rem 0.6rem;
    border-radius: 6px;
  }
  .banner-sync {
    background: rgba(6, 78, 59, 0.72);
    color: #a7f3d0;
    border: 1px solid #10b981;
    padding: 0.8rem 1rem;
    border-radius: 12px;
    margin-bottom: 1rem;
  }
  .banner-pendiente {
    background: rgba(120, 53, 15, 0.68);
    color: #fde68a;
    border: 1px solid #f59e0b;
    padding: 0.8rem 1rem;
    border-radius: 12px;
    margin-bottom: 1rem;
  }
  .banner-alerta {
    background: rgba(127, 29, 29, 0.78);
    color: #fecaca;
    border: 1px solid #ef4444;
    padding: 0.8rem 1rem;
    border-radius: 12px;
    margin-bottom: 1rem;
  }
  .kpis-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(145px, 1fr));
    gap: 0.85rem;
    margin-bottom: 1.35rem;
  }
  .kpi-card {
    text-align: left;
    cursor: pointer;
    font-family: inherit;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: 14px;
    padding: 1rem 1.15rem;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }
  .kpi-card.kpi-seleccionado {
    border-color: #8b5cf6;
    background: rgba(124, 58, 237, 0.14);
  }
  .kpi-label {
    font-size: 0.76rem;
    text-transform: uppercase;
    color: var(--text-secondary);
    font-weight: 700;
  }
  .kpi-valor {
    font-size: 1.65rem;
    font-weight: 800;
    color: #ffffff;
  }
  .kpi-verde { color: #34d399; }
  .kpi-azul { color: #60a5fa; }
  .kpi-ambar { color: #fbbf24; }
  .kpi-rojo { color: #f87171; }
  .panel-principal {
    background: var(--bg-surface);
    padding: 1.65rem;
    border-radius: 18px;
    border: 1px solid var(--border-subtle);
  }
  .cabecera-seccion {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-end;
    gap: 1rem;
    margin-bottom: 1.35rem;
    padding-bottom: 1.1rem;
    border-bottom: 1px solid var(--border-subtle);
  }
  .cabecera-seccion h2 {
    margin: 0;
  }
  .desc-seccion {
    margin: 0.25rem 0 0;
    font-size: 0.88rem;
    color: var(--text-secondary);
  }
  .caja-filtro select {
    padding: 0.55rem 0.85rem;
    background: var(--bg-elevated);
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 10px;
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
    align-items: center;
    padding: 1rem 1.25rem;
    border: 1px solid var(--border-subtle);
    border-radius: 13px;
    text-decoration: none;
    color: #f8fafc;
    background: var(--bg-elevated);
  }
  .info-izq {
    display: flex;
    align-items: center;
    gap: 0.9rem;
  }
  .avatar-sub {
    width: 40px;
    height: 40px;
    border-radius: 10px;
    background: rgba(124, 58, 237, 0.16);
    color: #c4b5fd;
    font-weight: 800;
    display: grid;
    place-items: center;
  }
  .id-sub {
    display: block;
    font-weight: 700;
  }
  .fecha-sub {
    display: block;
    font-size: 0.83rem;
    color: var(--text-secondary);
  }
  .info-der {
    display: flex;
    align-items: center;
    gap: 0.9rem;
  }
  .pill-estado {
    padding: 0.28rem 0.78rem;
    border-radius: 999px;
    font-size: 0.78rem;
    font-weight: 700;
  }
  .estado-activa { background: rgba(16, 185, 129, 0.15); color: #6ee7b7; }
  .estado-pendiente { background: rgba(245, 158, 11, 0.15); color: #fcd34d; }
  .estado-pagada { background: rgba(59, 130, 246, 0.18); color: #93c5fd; }
  .estado-vencida { background: rgba(239, 68, 68, 0.15); color: #fca5a5; }
  .flecha {
    font-size: 0.86rem;
    font-weight: 700;
    color: #c4b5fd;
  }
  .grid-planes {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(265px, 1fr));
    gap: 1.25rem;
  }
  .tarjeta-plan {
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: 16px;
    padding: 1.65rem;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: 1.1rem;
  }
  .tarjeta-plan.destacado {
    border-color: #8b5cf6;
  }
  .plan-tag {
    font-size: 0.7rem;
    font-weight: 800;
    padding: 0.22rem 0.65rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
  }
  .precio-plan {
    font-size: 2.2rem;
    font-weight: 800;
  }
  .precio-plan span {
    font-size: 0.9rem;
    color: var(--text-secondary);
  }
  .beneficios-plan {
    padding-left: 1.15rem;
    color: #cbd5e1;
    font-size: 0.89rem;
    display: grid;
    gap: 0.55rem;
  }
  .btn-plan {
    display: block;
    width: 100%;
    text-align: center;
    padding: 0.75rem 1rem;
    border-radius: 10px;
    border: none;
    background: rgba(255, 255, 255, 0.08);
    color: #ffffff;
    font-weight: 700;
    font-family: inherit;
    cursor: pointer;
  }
  .btn-plan-destacado {
    background: linear-gradient(135deg, #8b5cf6, #4f46e5);
  }
  .footer-pro {
    margin-top: 2.5rem;
    padding-top: 1.25rem;
    border-top: 1px solid var(--border-subtle);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.75rem;
    font-size: 0.82rem;
    color: var(--text-secondary);
  }
  .footer-links {
    display: flex;
    gap: 0.6rem;
  }
  .footer-links a {
    color: #cbd5e1;
    text-decoration: none;
  }
</style>