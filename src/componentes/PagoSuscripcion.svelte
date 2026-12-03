<script lang="ts">
  import { onMount } from 'svelte';
  import { cargarModuloPago } from '../moduloPago';
  import { sesionState, invalidarSesionVencida } from '../lib/sesion.svelte';
  import { supabase } from '../lib/supabase';
  import { gastarCupon, type CuponActivo } from '../cupon';
  import type { Suscripcion } from '../tipos';

  let {
    suscripcion,
    monto,
    cupon = null,
    alPagar = async () => {}
  }: {
    suscripcion: Suscripcion;
    monto: number;
    cupon?: CuponActivo | null;
    alPagar?: () => Promise<void>;
  } = $props();

  let estadoCarga = $state<'cargando' | 'listo' | 'error'>('cargando');
  let mensajePago = $state('');
  let errorPago = $state('');

  onMount(async () => {
    if (!sesionState.autenticado) return;
    try {
      await cargarModuloPago();
      estadoCarga = 'listo';
    } catch (err: any) {
      console.warn(err?.message || 'No se pudo cargar el módulo de pago');
      estadoCarga = 'error';
    }
  });

  async function alCompletar(evento: Event) {
    const detail = (evento as CustomEvent).detail as {
      pedido: string;
      monto: number;
      cupon: string | null;
      referencia: string;
    };

    errorPago = '';
    mensajePago = 'Registrando pago aprobado en Supabase...';

    const headers: Record<string, string> = {
      apikey: 'sb_publishable_6EcKknEhJsI9YB3beA1Xxw_WxK1Ec90',
      'Content-Type': 'application/json',
      Prefer: 'return=representation'
    };
    if (sesionState.token) {
      headers['Authorization'] = `Bearer ${sesionState.token}`;
    }

    try {
      const url = `https://aqiwzhspancaxhvxlkuj.supabase.co/rest/v1/suscripciones?id=eq.${suscripcion.id}&estado=eq.Pendiente`;
      const resp = await fetch(url, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({ estado: 'Pagada' })
      });

      if (resp.status === 401) {
        await invalidarSesionVencida();
        errorPago = 'Error: el pago se aprobó, pero su sesión venció (401). Inicie sesión de nuevo.';
        mensajePago = '';
        return;
      }

      if (!resp.ok) {
        errorPago = `Error: el pago se aprobó, pero la suscripción no cambió (respondió ${resp.status}).`;
        mensajePago = '';
        return;
      }

      await supabase.from('pagos').insert([
        {
          suscripcion_id: suscripcion.id,
          monto: detail.monto,
          foto_url: `pago_online_${detail.referencia}.jpg`
        }
      ]);

      if (detail.cupon) {
        gastarCupon();
      }

      mensajePago = `Pago registrado: la suscripción #${suscripcion.id} pasó a «Pagada» (Ref. ${detail.referencia}).`;
      await alPagar();
    } catch {
      errorPago = 'Error de red al confirmar el pago en Supabase.';
      mensajePago = '';
    }
  }

  function alRechazar(evento: Event) {
    const detail = (evento as CustomEvent).detail as { motivo?: string };
    mensajePago = '';
    errorPago = detail?.motivo || 'El pago fue rechazado; la suscripción sigue Pendiente.';
  }
</script>

<div class="bloque-pago">
  {#if !sesionState.autenticado}
    <p class="aviso-sesion">Para pagar esta membresía, primero inicie sesión.</p>
  {:else if estadoCarga === 'cargando'}
    <p role="status">Cargando pasarela de pago...</p>
  {:else if estadoCarga === 'error'}
    <p role="alert" class="aviso-caido">
      El pago no está disponible ahora. Puede seguir consultando las demás vistas del gimnasio.
    </p>
  {:else}
    <modulo-pago
      monto={monto}
      pedido={'suscripcion-' + suscripcion.id}
      cupon={cupon?.codigo ?? ''}
      onpago-completado={alCompletar}
      onpago-rechazado={alRechazar}
    ></modulo-pago>
  {/if}

  {#if mensajePago}
    <p role="status" class="msg-ok">{mensajePago}</p>
  {/if}
  {#if errorPago}
    <p role="alert" class="msg-err">{errorPago}</p>
  {/if}
</div>

<style>
  .bloque-pago {
    margin: 1.25rem 0;
  }
  .aviso-caido {
    background: #78350f;
    color: #fde68a;
    padding: 0.75rem 1rem;
    border-radius: 6px;
    font-weight: bold;
  }
  .aviso-sesion {
    color: #d1d5db;
    font-style: italic;
  }
  .msg-ok {
    background: #14532d;
    color: #bbf7d0;
    padding: 0.75rem;
    border-radius: 6px;
    font-weight: bold;
    margin-top: 0.75rem;
  }
  .msg-err {
    background: #7f1d1d;
    color: #fecaca;
    padding: 0.75rem;
    border-radius: 6px;
    font-weight: bold;
    margin-top: 0.75rem;
  }
</style>