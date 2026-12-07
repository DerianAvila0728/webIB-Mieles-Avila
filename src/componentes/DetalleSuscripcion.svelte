<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '../lib/supabase';
  import { sesionState } from '../lib/sesion.svelte';
  import PagoSuscripcion from './PagoSuscripcion.svelte';
  import type { CuponActivo } from '../cupon';
  import type { Suscripcion, Plan } from '../tipos';

  interface PagoRegistro {
    id: number;
    monto: number;
    foto_url?: string | null;
    creado_en?: string;
  }

  interface AsistenciaRegistro {
    id: number | string;
    fecha: string;
    pendiente?: boolean;
  }

  let {
    suscripcion,
    cupon = null,
    alActualizar = async () => {},
  }: {
    suscripcion?: Suscripcion;
    cupon?: CuponActivo | null;
    alActualizar?: () => Promise<void>;
  } = $props();

  let planInfo = $state<Plan | null>(null);
  let clienteNombre = $state('');
  let pagos = $state<PagoRegistro[]>([]);
  let asistencias = $state<AsistenciaRegistro[]>([]);
  let cargandoExtras = $state(true);

  let renovando = $state(false);
  let registrandoCheckin = $state(false);
  let mensajeAccion = $state('');
  let errorAccion = $state('');
  let metaSemanal = $state(4);

  let diasRestantes = $derived.by(() => {
    if (!suscripcion?.fin) return 0;
    const hoy = new Date();
    hoy.setHours(0, 0, 0, 0);
    const fechaFin = new Date(suscripcion.fin + 'T00:00:00');
    return Math.ceil((fechaFin.getTime() - hoy.getTime()) / 86400000);
  });

  let diasTotalesPlan = $derived(planInfo?.dias ?? 30);

  let porcentajeVigencia = $derived.by(() => {
    if (diasRestantes <= 0) return 0;
    const pct = Math.round((diasRestantes / diasTotalesPlan) * 100);
    return Math.min(100, Math.max(6, pct));
  });

  let estadoVigencia = $derived.by(() => {
    if (!suscripcion) return 'sin-datos';
    if (suscripcion.estado === 'Vencida' || diasRestantes < 0) return 'vencida';
    if (diasRestantes <= 3) return 'por-vencer';
    return 'vigente';
  });

  let asistenciasSemana = $derived.by(() => {
    const hace7Dias = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
    return asistencias.filter((a) => a.fecha >= hace7Dias).length;
  });

  onMount(() => {
    try {
      const perfilRaw = localStorage.getItem('gym.perfil_fitness');
      if (perfilRaw) {
        const perfil = JSON.parse(perfilRaw);
        const match = String(perfil?.diasSemana || '').match(/\d+/);
        if (match) metaSemanal = Number(match[0]);
      }
    } catch {
      metaSemanal = 4;
    }
  });

  $effect(() => {
    if (suscripcion?.id) {
      cargarDetallesExtra(suscripcion);
    }
  });

  async function cargarDetallesExtra(sub: Suscripcion) {
    cargandoExtras = true;
    clienteNombre = '';

    try {
      const raw = localStorage.getItem('gym.clientes_suscripciones');
      if (raw) {
        const cache = JSON.parse(raw);
        if (cache[String(sub.id)]?.nombre) {
          clienteNombre = cache[String(sub.id)].nombre;
        }
      }
    } catch {
      // Ignora error de parseo
    }

    try {
      const [resUser, resPlan, resPagos, resAsist] = await Promise.all([
        supabase.from('usuarios').select('nombre, email').eq('id', sub.usuario_id).maybeSingle(),
        supabase.from('planes').select('*').eq('id', sub.plan_id).maybeSingle(),
        supabase
          .from('pagos')
          .select('*')
          .eq('suscripcion_id', sub.id)
          .order('id', { ascending: false }),
        supabase
          .from('asistencias')
          .select('*')
          .eq('suscripcion_id', sub.id)
          .order('id', { ascending: false })
          .limit(10),
      ]);

      if (resUser.data?.nombre) {
        clienteNombre = resUser.data.nombre;
      } else if (!clienteNombre && resUser.data?.email) {
        clienteNombre = resUser.data.email;
      }

      if (resPlan.data) planInfo = resPlan.data as Plan;
      pagos = (resPagos.data as PagoRegistro[]) ?? [];
      asistencias = (resAsist.data as AsistenciaRegistro[]) ?? [];
    } catch {
      // Mantiene datos actuales si no hay red
    } finally {
      cargandoExtras = false;
    }
  }

  async function registrarAsistencia() {
    if (!suscripcion || registrandoCheckin) return;
    errorAccion = '';
    mensajeAccion = '';

    if (suscripcion.estado === 'Vencida' || diasRestantes < 0) {
      errorAccion = 'No se puede registrar ingreso: la suscripción está vencida.';
      return;
    }

    registrandoCheckin = true;
    const hoyStr = new Date().toISOString().split('T')[0];

    try {
      const { error } = await supabase.from('asistencias').insert({
        suscripcion_id: suscripcion.id,
        fecha: hoyStr,
      });

      if (error) throw error;

      mensajeAccion = `¡Ingreso registrado para hoy (${hoyStr})!`;
      await cargarDetallesExtra(suscripcion);
    } catch {
      asistencias = [
        { id: `local-${Date.now()}`, fecha: hoyStr, pendiente: true },
        ...asistencias,
      ];
      mensajeAccion = 'Sin señal: asistencia guardada localmente como Pendiente.';
    } finally {
      registrandoCheckin = false;
    }
  }

  async function renovarMembresia() {
    if (!suscripcion || renovando) return;
    renovando = true;
    errorAccion = '';
    mensajeAccion = '';

    try {
      const diasAgregar = planInfo?.dias ?? 30;
      const baseFecha = diasRestantes > 0 ? new Date(suscripcion.fin + 'T00:00:00') : new Date();
      const nuevaFin = new Date(baseFecha.getTime() + diasAgregar * 86400000)
        .toISOString()
        .split('T')[0];

      const { data: nuevaSub, error } = await supabase
        .from('suscripciones')
        .insert({
          usuario_id: suscripcion.usuario_id,
          plan_id: suscripcion.plan_id,
          fin: nuevaFin,
          estado: 'Pendiente',
        })
        .select()
        .single();

      if (error || !nuevaSub) {
        throw new Error(error?.message || 'No se pudo generar la renovación.');
      }

      if (clienteNombre) {
        try {
          const raw = localStorage.getItem('gym.clientes_suscripciones');
          const mapa = raw ? JSON.parse(raw) : {};
          mapa[String(nuevaSub.id)] = { nombre: clienteNombre, email: sesionState.correo || '' };
          localStorage.setItem('gym.clientes_suscripciones', JSON.stringify(mapa));
        } catch {}
      }

      mensajeAccion = `Renovación #${nuevaSub.id} creada. Completa el pago a continuación.`;
      await alActualizar();
      window.location.hash = `#/suscripciones/${nuevaSub.id}`;
    } catch (err: any) {
      errorAccion = err?.message || 'Error al renovar la suscripción.';
    } finally {
      renovando = false;
    }
  }
</script>

{#if !suscripcion}
  <section class="detalle-vacio">
    <h2>Suscripción no encontrada</h2>
    <p>Es posible que el registro haya sido eliminado o aún esté cargando.</p>
    <a href="#/suscripciones" class="btn-volver">← Volver al listado</a>
  </section>
{:else}
  <section class="detalle-shell" aria-labelledby="titulo-detalle-sub">
    <div class="top-nav">
      <a href="#/suscripciones" class="btn-volver">← Volver a Suscripciones</a>
      <span class="pill-estado estado-{suscripcion.estado.toLowerCase()}">
        {suscripcion.estado}
      </span>
    </div>

    <article class="card-principal">
      <div class="cabecera-detalle">
        <div>
          <span class="eyebrow">FICHA DE MEMBRESÍA</span>
          <h2 id="titulo-detalle-sub">Suscripción #{suscripcion.id}</h2>
          {#if clienteNombre}
            <p class="titular-badge">Cliente: <strong>{clienteNombre}</strong></p>
          {/if}
          <p class="sub-plan">
            Plan #{suscripcion.plan_id} · ${planInfo?.precio ?? 29.99} ({diasTotalesPlan} días) · Vence el <strong>{suscripcion.fin}</strong>
          </p>
        </div>

        <div class="contador-dias {estadoVigencia}">
          {#if diasRestantes > 0}
            <strong>{diasRestantes}</strong>
            <span>{diasRestantes === 1 ? 'día restante' : 'días restantes'}</span>
          {:else if diasRestantes === 0}
            <strong>HOY</strong>
            <span>Vence hoy</span>
          {:else}
            <strong>{Math.abs(diasRestantes)}</strong>
            <span>días vencida</span>
          {/if}
        </div>
      </div>

      <div class="barra-vigencia-box">
        <div class="barra-labels">
          <span>Vigencia del período</span>
          <span>
            {diasRestantes > 0
              ? `${diasRestantes} de ${diasTotalesPlan} días disponibles`
              : 'Período finalizado'}
          </span>
        </div>
        <div class="barra-track" role="progressbar" aria-valuenow={porcentajeVigencia} aria-valuemin={0} aria-valuemax={100}>
          <div class="barra-fill {estadoVigencia}" style="width: {porcentajeVigencia}%"></div>
        </div>
      </div>

      {#if estadoVigencia === 'por-vencer' || estadoVigencia === 'vencida'}
        <div class="banner-renovacion">
          <div>
            <strong>
              {estadoVigencia === 'vencida'
                ? 'La membresía ha vencido'
                : 'La membresía está por vencer'}
            </strong>
            <p>Extiende el acceso por {diasTotalesPlan} días más manteniendo el mismo plan.</p>
          </div>
          <button type="button" class="btn-renovar" onclick={renovarMembresia} disabled={renovando}>
            {renovando ? 'Generando renovación...' : '↻ Renovar Membresía'}
          </button>
        </div>
      {/if}
    </article>

    {#if mensajeAccion}
      <p class="alerta-ok" role="status">{mensajeAccion}</p>
    {/if}
    {#if errorAccion}
      <p class="alerta-err" role="alert">{errorAccion}</p>
    {/if}

    {#if suscripcion.estado === 'Pendiente'}
      <section class="bloque-card">
        <h3>Completar Pago de Suscripción</h3>
        <PagoSuscripcion
          {suscripcion}
          monto={planInfo?.precio ?? 29.99}
          {cupon}
          alPagar={async () => {
            await alActualizar();
            await cargarDetallesExtra(suscripcion!);
          }}
        />
      </section>
    {/if}

    <div class="grid-inferior">
      <section class="bloque-card">
        <div class="cabecera-bloque">
          <div>
            <h3>Control de Asistencia</h3>
            <p class="desc-bloque">
              Racha semanal: <strong>{asistenciasSemana} de {metaSemanal} días</strong> cumplidos
            </p>
          </div>
          <button
            type="button"
            class="btn-checkin"
            onclick={registrarAsistencia}
            disabled={registrandoCheckin || estadoVigencia === 'vencida'}
          >
            {registrandoCheckin ? 'Registrando...' : '✓ Registrar Ingreso Hoy'}
          </button>
        </div>

        {#if cargandoExtras}
          <p class="texto-tenue">Cargando historial...</p>
        {:else if asistencias.length === 0}
          <p class="texto-tenue">Aún no hay asistencias registradas en esta suscripción.</p>
        {:else}
          <ul class="lista-mini">
            {#each asistencias as a}
              <li>
                <span>Ingreso registrado · <strong>{a.fecha}</strong></span>
                <span class="badge-mini {a.pendiente ? 'pend' : 'ok'}">
                  {a.pendiente ? 'Pendiente sync' : 'Confirmado'}
                </span>
              </li>
            {/each}
          </ul>
        {/if}
      </section>

      <section class="bloque-card">
        <h3>Comprobantes de Pago</h3>
        <p class="desc-bloque">Transacciones vinculadas a la suscripción #{suscripcion.id}</p>

        {#if cargandoExtras}
          <p class="texto-tenue">Consultando pagos...</p>
        {:else if pagos.length === 0}
          <p class="texto-tenue">No hay pagos registrados todavía.</p>
        {:else}
          <ul class="lista-mini">
            {#each pagos as p}
              <li>
                <div>
                  <strong>${Number(p.monto).toFixed(2)} USD</strong>
                  <span class="ref-code">
                    {p.foto_url?.replace('SIMULADO:', 'Ref: ') || `Pago #${p.id}`}
                  </span>
                </div>
                <span class="badge-mini ok">Aprobado</span>
              </li>
            {/each}
          </ul>
        {/if}
      </section>
    </div>
  </section>
{/if}

<style>
  .detalle-shell {
    display: grid;
    gap: 1.25rem;
  }
  .top-nav {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .btn-volver {
    display: inline-block;
    padding: 0.45rem 0.9rem;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid var(--border-subtle);
    color: #e2e8f0;
    text-decoration: none;
    font-size: 0.85rem;
    font-weight: 600;
  }
  .card-principal,
  .bloque-card {
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    border-radius: 18px;
    padding: 1.5rem;
  }
  .cabecera-detalle {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1.25rem;
  }
  .eyebrow {
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #a78bfa;
  }
  .cabecera-detalle h2 {
    margin: 0.2rem 0;
    font-size: 1.55rem;
  }
  .titular-badge {
    margin: 0.2rem 0 0.35rem;
    font-size: 0.95rem;
    color: #6ee7b7;
  }
  .sub-plan {
    margin: 0;
    color: var(--text-secondary);
    font-size: 0.9rem;
  }
  .contador-dias {
    text-align: center;
    padding: 0.75rem 1.2rem;
    border-radius: 14px;
    min-width: 120px;
    border: 1px solid rgba(16, 185, 129, 0.4);
    background: rgba(16, 185, 129, 0.12);
  }
  .contador-dias strong {
    display: block;
    font-size: 1.5rem;
    line-height: 1.1;
    color: #6ee7b7;
  }
  .contador-dias span {
    font-size: 0.75rem;
    color: #cbd5e1;
  }
  .contador-dias.por-vencer {
    border-color: rgba(245, 158, 11, 0.45);
    background: rgba(245, 158, 11, 0.14);
  }
  .contador-dias.por-vencer strong {
    color: #fcd34d;
  }
  .contador-dias.vencida {
    border-color: rgba(239, 68, 68, 0.45);
    background: rgba(239, 68, 68, 0.14);
  }
  .contador-dias.vencida strong {
    color: #fca5a5;
  }
  .barra-vigencia-box {
    display: grid;
    gap: 0.45rem;
  }
  .barra-labels {
    display: flex;
    justify-content: space-between;
    font-size: 0.8rem;
    color: var(--text-secondary);
  }
  .barra-track {
    height: 10px;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
  }
  .barra-fill {
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, #10b981, #34d399);
    transition: width 0.3s ease;
  }
  .barra-fill.por-vencer {
    background: linear-gradient(90deg, #f59e0b, #fbbf24);
  }
  .barra-fill.vencida {
    background: #ef4444;
  }
  .banner-renovacion {
    margin-top: 1.25rem;
    padding: 1rem 1.2rem;
    border-radius: 12px;
    background: rgba(124, 58, 237, 0.16);
    border: 1px solid rgba(139, 92, 246, 0.45);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.85rem;
  }
  .banner-renovacion p {
    margin: 0.2rem 0 0;
    font-size: 0.84rem;
    color: #cbd5e1;
  }
  .btn-renovar {
    padding: 0.65rem 1.1rem;
    border-radius: 10px;
    border: none;
    background: linear-gradient(135deg, #7c3aed, #6d28d9);
    color: #fff;
    font-weight: 700;
    cursor: pointer;
  }
  .grid-inferior {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.25rem;
  }
  @media (max-width: 780px) {
    .grid-inferior {
      grid-template-columns: 1fr;
    }
  }
  .cabecera-bloque {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 0.85rem;
  }
  .bloque-card h3 {
    margin: 0;
    font-size: 1.1rem;
  }
  .desc-bloque {
    margin: 0.2rem 0 0.85rem;
    font-size: 0.84rem;
    color: var(--text-secondary);
  }
  .btn-checkin {
    padding: 0.55rem 0.95rem;
    border-radius: 10px;
    border: none;
    background: linear-gradient(135deg, #10b981, #059669);
    color: #022c22;
    font-weight: 800;
    font-size: 0.82rem;
    cursor: pointer;
  }
  .btn-checkin:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
  .lista-mini {
    list-style: none;
    padding: 0;
    margin: 0;
    display: grid;
    gap: 0.55rem;
  }
  .lista-mini li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.65rem 0.85rem;
    border-radius: 10px;
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    font-size: 0.85rem;
  }
  .ref-code {
    display: block;
    font-size: 0.76rem;
    color: var(--text-secondary);
  }
  .badge-mini {
    font-size: 0.72rem;
    font-weight: 700;
    padding: 0.2rem 0.6rem;
    border-radius: 999px;
  }
  .badge-mini.ok {
    background: rgba(16, 185, 129, 0.18);
    color: #6ee7b7;
  }
  .badge-mini.pend {
    background: rgba(245, 158, 11, 0.2);
    color: #fcd34d;
  }
  .pill-estado {
    font-size: 0.78rem;
    font-weight: 800;
    padding: 0.3rem 0.8rem;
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
  .texto-tenue {
    color: var(--text-secondary);
    font-size: 0.85rem;
  }
  .alerta-ok {
    background: rgba(16, 185, 129, 0.18);
    border: 1px solid #10b981;
    color: #a7f3d0;
    padding: 0.7rem 1rem;
    border-radius: 10px;
    font-size: 0.86rem;
    margin: 0;
  }
  .alerta-err {
    background: rgba(239, 68, 68, 0.18);
    border: 1px solid #ef4444;
    color: #fecaca;
    padding: 0.7rem 1rem;
    border-radius: 10px;
    font-size: 0.86rem;
    margin: 0;
  }
</style>