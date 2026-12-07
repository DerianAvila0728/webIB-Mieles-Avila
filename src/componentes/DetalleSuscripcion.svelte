<script lang="ts">
  import { supabase } from '../lib/supabase';
  import { sesionState, invalidarSesionVencida } from '../lib/sesion.svelte';
  import PagoSuscripcion from './PagoSuscripcion.svelte';
  import type { CuponActivo } from '../cupon';
  import type { Suscripcion, Pago, Asistencia, Usuario, Plan } from '../tipos';

  let {
    suscripcion = null,
    cupon = null,
    alActualizar = async () => {}
  }: {
    suscripcion: Suscripcion | null;
    cupon?: CuponActivo | null;
    alActualizar?: () => Promise<void>;
  } = $props();

  let usuarioAsociado = $state<Usuario | null>(null);
  let planAsociado = $state<Plan | null>(null);
  let pagos = $state<Pago[]>([]);
  let asistencias = $state<Asistencia[]>([]);
  let cargandoDetalle = $state(false);
  let errorDetalle = $state('');
  let mensajeAviso = $state('');

  $effect(() => {
    if (suscripcion) {
      cargarRelaciones(suscripcion);
    } else {
      usuarioAsociado = null;
      planAsociado = null;
      pagos = [];
      asistencias = [];
    }
  });

  async function cargarRelaciones(sub: Suscripcion) {
    cargandoDetalle = true;
    errorDetalle = '';
    mensajeAviso = '';

    try {
      const [resUser, resPlan, resPagos, resAsist] = await Promise.all([
        supabase.from('usuarios').select('*').eq('id', sub.usuario_id).single(),
        supabase.from('planes').select('*').eq('id', sub.plan_id).single(),
        supabase.from('pagos').select('*').eq('suscripcion_id', sub.id),
        supabase.from('asistencias').select('*').eq('suscripcion_id', sub.id)
      ]);

      if (resUser.error && resPlan.error) {
        errorDetalle = 'No se pudo cargar el detalle de esta suscripción sin conexión.';
      }

      usuarioAsociado = (resUser.data as Usuario) || null;
      planAsociado = (resPlan.data as Plan) || null;
      pagos = (resPagos.data as Pago[]) || [];
      asistencias = (resAsist.data as Asistencia[]) || [];
    } catch {
      errorDetalle = 'Error de red al consultar los datos relacionados.';
    } finally {
      cargandoDetalle = false;
    }
  }

  async function cambiarEstadoSuscripcion(id: number, estadoActual: string, nuevoEstado: string) {
    mensajeAviso = `Guardando estado ${nuevoEstado}...`;

    const headers: Record<string, string> = {
      apikey: 'sb_publishable_6EcKknEhJsI9YB3beA1Xxw_WxK1Ec90',
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    };

    if (sesionState.token) {
      headers['Authorization'] = `Bearer ${sesionState.token}`;
    }

    try {
      const url = `https://aqiwzhspancaxhvxlkuj.supabase.co/rest/v1/suscripciones?id=eq.${id}&estado=eq.${estadoActual}`;
      const respuesta = await fetch(url, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ estado: nuevoEstado })
      });

      if (respuesta.status === 401) {
        await invalidarSesionVencida();
        mensajeAviso = 'Error: sesión vencida o no autorizada (401).';
        return;
      }

      if (!respuesta.ok) {
        mensajeAviso = `Error: la suscripción no cambió (respondió ${respuesta.status}).`;
        return;
      }

      const filas = await respuesta.json();

      if (filas.length === 0) {
        mensajeAviso = 'No se pudo cambiar: no tiene permiso o alguien más modificó el registro. Actualizando...';
        await alActualizar();
        return;
      }

      mensajeAviso = `Suscripción #${id} pasó a "${nuevoEstado}".`;
      await alActualizar();
    } catch {
      mensajeAviso = 'Error: no hubo respuesta de Supabase. La suscripción no cambió.';
    }
  }
</script>

<section class="detalle-card" aria-labelledby="titulo-detalle">
  {#if suscripcion}
    <div class="cabecera-detalle">
      <h2 id="titulo-detalle">Detalle Suscripción #{suscripcion.id}</h2>
      <a href="#/suscripciones" class="btn-volver">← Volver al listado</a>
    </div>

    {#if cargandoDetalle}
      <p role="status">Cargando información de la suscripción...</p>
    {/if}

    {#if errorDetalle}
      <p role="alert" class="alerta-error">{errorDetalle}</p>
    {/if}

    {#if usuarioAsociado}
      <p><strong>Cliente:</strong> {usuarioAsociado.nombre} ({usuarioAsociado.rol})</p>
    {/if}

    {#if planAsociado}
      <p><strong>Plan Contratado:</strong> ${planAsociado.precio} ({planAsociado.dias} días)</p>
    {/if}

    <p>
      <strong>Estado actual:</strong>
      <span class="badge estado-{suscripcion.estado.toLowerCase()}">{suscripcion.estado}</span>
    </p>

    {#if suscripcion.estado === 'Pendiente' && planAsociado}
      <PagoSuscripcion
        {suscripcion}
        monto={planAsociado.precio}
        {cupon}
        alPagar={alActualizar}
      />
    {/if}

    {#if mensajeAviso}
      <p role="status" class="aviso-estado">{mensajeAviso}</p>
    {/if}

    <div class="acciones-estado">
      {#if suscripcion.estado !== 'Activa'}
        <button type="button" onclick={() => cambiarEstadoSuscripcion(suscripcion!.id, suscripcion!.estado, 'Activa')}>
          Pasar a Activa
        </button>
      {/if}
      {#if suscripcion.estado !== 'Pendiente'}
        <button type="button" onclick={() => cambiarEstadoSuscripcion(suscripcion!.id, suscripcion!.estado, 'Pendiente')}>
          Pasar a Pendiente
        </button>
      {/if}
      {#if suscripcion.estado !== 'Vencida'}
        <button type="button" onclick={() => cambiarEstadoSuscripcion(suscripcion!.id, suscripcion!.estado, 'Vencida')}>
          Pasar a Vencida
        </button>
      {/if}
    </div>

    <p><strong>Vence el:</strong> {suscripcion.fin}</p>

    <h3>Pagos Relacionados</h3>
    <ul>
      {#each pagos as p}
        <li>
          Monto: ${p.monto}
          {#if p.foto_url}
            <br /><small>Referencia de pago: {p.foto_url}</small>
          {/if} 
        </li>
      {:else}
        <li>No hay pagos registrados para esta suscripción.</li>
      {/each}
    </ul>

    <h3>Asistencias</h3>
    <ul>
      {#each asistencias as a}
        <li>Ingreso: {a.ingreso} — Nota: {a.nota}</li>
      {:else}
        <li>No hay asistencias registradas todavía.</li>
      {/each}
    </ul>
  {:else}
    <h2 id="titulo-detalle">Detalle de Suscripción</h2>
    <p>No se encontró la suscripción solicitada o aún no has seleccionado una del listado.</p>
    <a href="#/suscripciones" class="btn-volver">Ir al listado</a>
  {/if}
</section>

<style>
  .detalle-card {
    background: #1e1e1e;
    padding: 1.5rem;
    border-radius: 8px;
    border: 1px solid #374151;
    color: #f3f4f6;
  }
  .cabecera-detalle {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    margin-bottom: 1rem;
  }
  .btn-volver {
    color: #c4b5fd;
    text-decoration: underline;
    font-weight: bold;
  }
  .badge {
    padding: 2px 8px;
    border-radius: 4px;
    font-weight: bold;
  }
  .estado-activa { background: #14532d; color: #86efac; }
  .estado-pendiente { background: #78350f; color: #fde68a; }
  .estado-pagada { background: #1e3a8a; color: #93c5fd; }
  .estado-vencida { background: #7f1d1d; color: #fca5a5; }
  .aviso-estado {
    background: #27272a;
    color: #fff;
    padding: 0.75rem;
    border-left: 4px solid #f59e0b;
    margin: 0.75rem 0;
  }
  .alerta-error {
    background: #7f1d1d;
    color: #fecaca;
    padding: 0.75rem;
    border-radius: 4px;
  }
  .acciones-estado {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin: 1rem 0;
  }
  button {
    padding: 0.55rem 0.9rem;
    cursor: pointer;
    border: none;
    border-radius: 4px;
    background-color: #16a34a;
    color: #ffffff;
    font-weight: bold;
  }
  button:hover {
    background-color: #15803d;
  }
</style>