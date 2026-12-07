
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
  let procesando = $state(false);

  onMount(async () => {
    try {
      // Cargar el componente independientemente del momento
      // en que se actualice el estado global de autenticación.
      await cargarModuloPago();
      estadoCarga = 'listo';
    } catch (error) {
      console.error('Error cargando módulo de pago:', error);
      estadoCarga = 'error';
    }
  });

  async function alCompletar(evento: Event) {
    if (procesando) return;

    const detail = (evento as CustomEvent).detail as {
      pedido: string;
      monto: number;
      cupon: string | null;
      referencia: string;
    };

    if (!detail || !detail.referencia || !Number.isFinite(detail.monto)) {
      errorPago = 'Los datos del pago simulado no son válidos.';
      return;
    }

    procesando = true;
    errorPago = '';
    mensajePago = 'Registrando pago en Supabase...';

    let pagoId: number | null = null;

    try {
      // Verificar que exista una sesión válida.
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        await invalidarSesionVencida();
        throw new Error('Tu sesión expiró. Inicia sesión nuevamente.');
      }

      // Comprobar que la suscripción todavía esté pendiente.
      const { data: subActual, error: errorSub } = await supabase
        .from('suscripciones')
        .select('id, estado')
        .eq('id', suscripcion.id)
        .maybeSingle();

      if (errorSub) throw errorSub;

      if (!subActual || subActual.estado !== 'Pendiente') {
        throw new Error(
          'Esta suscripción ya no está pendiente. Actualiza la página.'
        );
      }

      // Primero registrar el pago.
      const { data: pagoInsertado, error: errorPagoInsert } =
        await supabase
          .from('pagos')
          .insert({
            suscripcion_id: suscripcion.id,
            monto: detail.monto,
            foto_url: `SIMULADO:${detail.referencia}`
          })
          .select('id')
          .single();

      if (errorPagoInsert) {
        throw new Error(
          'No se pudo registrar el pago: ' + errorPagoInsert.message
        );
      }

      pagoId = pagoInsertado.id;

      // Después cambiar el estado de la suscripción.
      const { data: subActualizada, error: errorActualizar } =
        await supabase
          .from('suscripciones')
          .update({ estado: 'Pagada' })
          .eq('id', suscripcion.id)
          .eq('estado', 'Pendiente')
          .select('id')
          .maybeSingle();

      if (errorActualizar || !subActualizada) {
        // Intentar eliminar el pago si no se pudo actualizar
        // la suscripción, para evitar un registro inconsistente.
        await supabase
          .from('pagos')
          .delete()
          .eq('id', pagoId);

        pagoId = null;

        throw new Error(
          errorActualizar?.message ||
          'No se pudo actualizar el estado de la suscripción.'
        );
      }

      // Consumir cupón solamente después de confirmar el registro.
      if (detail.cupon) {
        gastarCupon();
      }

      mensajePago =
        `¡Pago simulado registrado correctamente! ` +
        `Suscripción #${suscripcion.id}. ` +
        `Referencia: ${detail.referencia}.`;

      // Actualizar el panel y las relaciones.
      await alPagar();

    } catch (error: any) {
      console.error('Error al confirmar pago:', error);

      errorPago =
        error?.message ||
        'Ocurrió un error al guardar el pago en Supabase.';

      mensajePago = '';

    } finally {
      procesando = false;
    }
  }

  function alRechazar(evento: Event) {
    const detail = (evento as CustomEvent).detail as {
      motivo?: string;
    };

    mensajePago = '';

    errorPago =
      detail?.motivo ||
      'El pago fue rechazado. La suscripción continúa pendiente.';
  }
</script>

<div class="bloque-pago">
  {#if !sesionState.autenticado}
    <p class="aviso-sesion">
      Para pagar esta membresía, primero inicia sesión.
    </p>

  {:else if estadoCarga === 'cargando'}
    <p role="status">Cargando método de pago...</p>

  {:else if estadoCarga === 'error'}
    <p role="alert" class="aviso-caido">
      No se pudo cargar el formulario de pago.
      Intenta actualizar la página.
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

  {#if procesando}
    <p role="status" class="msg-procesando">
      Guardando información del pago...
    </p>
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

  .msg-procesando {
    background: #1e3a8a;
    color: #bfdbfe;
    padding: 0.75rem;
    border-radius: 6px;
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
