<script lang="ts">
  import { supabase } from '../lib/supabase';
  import { sesionState, verificarSesion } from '../lib/sesion.svelte';
  import { pedirPropuesta } from '../asistente';
  import { recibirCupon } from '../cupon';
  import PagoSuscripcion from './PagoSuscripcion.svelte';
  import type { Plan, Suscripcion } from '../tipos';

  interface Props {
    planes: Plan[];
    alCompletar: () => Promise<void>;
  }

  let { planes, alCompletar }: Props = $props();

  let paso = $state<1 | 2 | 3 | 4>(1);

  let objetivo = $state('Ganar masa muscular');
  let experiencia = $state('Menos de 3 meses (Inicio)');
  let diasSemana = $state('3 días por semana');
  let equipamiento = $state('Gimnasio completo');

  let nivelDetectado = $state<'Principiante' | 'Intermedio' | 'Avanzado'>('Principiante');
  let planSugeridoId = $state<number>(1);
  let rutinaIA = $state('');
  let ejerciciosRecomendados = $state<string[]>([]);
  let analizandoIA = $state(false);

  let modoAuth = $state<'login' | 'registro'>('login');
  let email = $state('');
  let password = $state('');
  let nombre = $state('');
  let nombreCliente = $state('');
  let correoAutenticado = $state('');
  let errorAuth = $state('');
  let cargandoAuth = $state(false);

  let modalidadSuscripcion = $state<'prueba3dias' | 'planPago'>('prueba3dias');
  let guardandoSuscripcion = $state(false);
  let errorPlan = $state('');
  let suscripcionCreada = $state<Suscripcion | null>(null);
  let planElegidoObj = $state<Plan | null>(null);
  let cupon = $state(recibirCupon());

  function calcularNivelBase() {
    if (experiencia.includes('Más de 1 año')) {
      nivelDetectado = 'Avanzado';
      planSugeridoId = 3;
      ejerciciosRecomendados = [
        'Dominadas Pronas (Pull-Ups)',
        'Sentadilla Trasera con Barra',
        'Press de Banca Plano con Barra',
      ];
    } else if (experiencia.includes('3 a 12 meses')) {
      nivelDetectado = 'Intermedio';
      planSugeridoId = 2;
      ejerciciosRecomendados = [
        'Press de Banca Plano con Barra',
        'Peso Muerto Rumano con Mancuernas',
        'Sentadilla Trasera con Barra',
      ];
    } else {
      nivelDetectado = 'Principiante';
      planSugeridoId = 1;
      ejerciciosRecomendados = [
        'Press Inclinado con Mancuernas',
        'Remo Unilateral con Mancuerna',
        'Plancha Isométrica + Dead Bug',
      ];
    }

    if (equipamiento.includes('Solo peso corporal')) {
      ejerciciosRecomendados = [
        'Plancha Isométrica + Dead Bug',
        'Dominadas Pronas (Pull-Ups)',
        'Sentadilla Trasera con Barra',
      ];
    }
  }

  async function procesarCuestionario() {
    analizandoIA = true;
    calcularNivelBase();

    const resumenUsuario = `Nivel ${nivelDetectado}. Objetivo: ${objetivo}. Experiencia: ${experiencia}. Disponibilidad: ${diasSemana}. Equipo: ${equipamiento}.`;

    const { data: userData } = await supabase.auth.getUser();
    if (userData?.user) {
      correoAutenticado = userData.user.email || '';
      const metaNombre = userData.user.user_metadata?.nombre;
      if (metaNombre && !nombreCliente) nombreCliente = metaNombre;

      try {
        const propuesta = await pedirPropuesta({ text: resumenUsuario });
        rutinaIA = propuesta.rutina;
        planSugeridoId = propuesta.plan_id;
      } catch {
        rutinaIA = `Plan ${nivelDetectado} enfocado en ${objetivo.toLowerCase()} (${diasSemana}, ${equipamiento.toLowerCase()}) con progresión de cargas y control técnico.`;
      }
    } else {
      rutinaIA = `Plan ${nivelDetectado} enfocado en ${objetivo.toLowerCase()} (${diasSemana}, ${equipamiento.toLowerCase()}) con progresión de cargas y control técnico.`;
    }

    localStorage.setItem(
      'gym.perfil_fitness',
      JSON.stringify({
        nivel: nivelDetectado,
        objetivo,
        diasSemana,
        equipamiento,
        rutinaIA,
        ejerciciosRecomendados,
        planSugeridoId,
      })
    );

    analizandoIA = false;
    paso = userData?.user ? 3 : 2;
  }

  async function manejarAuth(e: Event) {
    e.preventDefault();
    errorAuth = '';
    cargandoAuth = true;

    try {
      if (modoAuth === 'login') {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          errorAuth = 'Correo o contraseña incorrectos.';
          cargandoAuth = false;
          return;
        }
        correoAutenticado = data.user?.email || email.trim();
        const metaNombre = data.user?.user_metadata?.nombre;
        if (metaNombre) nombreCliente = metaNombre;
      } else {
        const nombreLimpio = nombre.trim() || 'Cliente Fit';
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { nombre: nombreLimpio } },
        });
        if (error) {
          errorAuth = error.message;
          cargandoAuth = false;
          return;
        }
        correoAutenticado = data.user?.email || email.trim();
        nombreCliente = nombreLimpio;
      }

      await verificarSesion();

      try {
        const resumen = `Nivel ${nivelDetectado}. Objetivo: ${objetivo}. Días: ${diasSemana}. Equipo: ${equipamiento}.`;
        const propuestaIA = await pedirPropuesta({ text: resumen });
        if (propuestaIA?.rutina) {
          rutinaIA = propuestaIA.rutina;
        }
      } catch {
        // Mantiene la rutina base
      }

      paso = 3;
    } catch {
      errorAuth = 'Ocurrió un error al autenticar. Intenta nuevamente.';
    } finally {
      cargandoAuth = false;
    }
  }

  async function registrarOObtenerClienteId(nombreCompleto: string, correo?: string): Promise<number> {
    if (correo) {
      const { data: usuarioRow } = await supabase
        .from('usuarios')
        .select('id, nombre')
        .eq('email', correo)
        .maybeSingle();

      if (usuarioRow?.id && typeof usuarioRow.id === 'number') {
        if (nombreCompleto && usuarioRow.nombre !== nombreCompleto) {
          await supabase
            .from('usuarios')
            .update({ nombre: nombreCompleto })
            .eq('id', usuarioRow.id);
        }
        return usuarioRow.id;
      }

      const { data: nuevoUsuario } = await supabase
        .from('usuarios')
        .insert({
          nombre: nombreCompleto,
          email: correo,
        })
        .select('id')
        .maybeSingle();

      if (nuevoUsuario?.id && typeof nuevoUsuario.id === 'number') {
        return nuevoUsuario.id;
      }
    }

    const { data: primerUsuario } = await supabase
      .from('usuarios')
      .select('id')
      .order('id', { ascending: true })
      .limit(1)
      .maybeSingle();

    if (primerUsuario?.id && typeof primerUsuario.id === 'number') {
      return primerUsuario.id;
    }

    return 1;
  }

  function guardarClienteEnCache(subId: number, nombreCompleto: string, correo: string) {
    try {
      const raw = localStorage.getItem('gym.clientes_suscripciones');
      const mapa = raw ? JSON.parse(raw) : {};
      mapa[String(subId)] = { nombre: nombreCompleto, email: correo };
      localStorage.setItem('gym.clientes_suscripciones', JSON.stringify(mapa));
    } catch {
      // Ignora si storage está lleno
    }
  }

  async function confirmarSuscripcionInicial() {
    errorPlan = '';

    const clienteLimpio = nombreCliente.trim();
    if (clienteLimpio.length < 3) {
      errorPlan = 'Por favor ingresa el nombre y apellidos del cliente que hace la suscripción.';
      return;
    }

    guardandoSuscripcion = true;

    try {
      const { data: authData } = await supabase.auth.getUser();
      const user = authData?.user;

      if (!user) {
        errorAuth = 'Tu sesión expiró. Inicia sesión nuevamente.';
        paso = 2;
        guardandoSuscripcion = false;
        return;
      }

      const correoFinal = user.email || correoAutenticado;
      const usuarioIdEntero = await registrarOObtenerClienteId(clienteLimpio, correoFinal);
      const hoy = new Date();

      if (modalidadSuscripcion === 'prueba3dias') {
        const finPrueba = new Date(hoy.getTime() + 3 * 86400000).toISOString().split('T')[0];
        const planBase = planes[0]?.id ?? 1;

        const { data: subPrueba, error } = await supabase
          .from('suscripciones')
          .insert({
            usuario_id: usuarioIdEntero,
            plan_id: planBase,
            fin: finPrueba,
            estado: 'Activa',
          })
          .select()
          .single();

        if (error) {
          errorPlan = 'No se pudo activar la prueba gratuita: ' + error.message;
          guardandoSuscripcion = false;
          return;
        }

        if (subPrueba?.id) {
          guardarClienteEnCache(subPrueba.id, clienteLimpio, correoFinal);
        }

        localStorage.setItem('gym.onboarding_completado', 'true');
        await alCompletar();
      } else {
        const planObj = planes.find((p) => p.id === Number(planSugeridoId)) ??
          planes[0] ?? { id: Number(planSugeridoId), precio: 29.99, dias: 30 };

        const finPlan = new Date(hoy.getTime() + planObj.dias * 86400000).toISOString().split('T')[0];

        const { data: subInsertada, error } = await supabase
          .from('suscripciones')
          .insert({
            usuario_id: usuarioIdEntero,
            plan_id: planObj.id,
            fin: finPlan,
            estado: 'Pendiente',
          })
          .select()
          .single();

        if (error || !subInsertada) {
          errorPlan = 'No se pudo registrar el plan: ' + (error?.message || 'Error desconocido');
          guardandoSuscripcion = false;
          return;
        }

        guardarClienteEnCache(subInsertada.id, clienteLimpio, correoFinal);
        suscripcionCreada = subInsertada as Suscripcion;
        planElegidoObj = planObj;
        paso = 4;
      }
    } catch {
      errorPlan = 'Error inesperado al guardar la suscripción.';
    } finally {
      guardandoSuscripcion = false;
    }
  }

  async function alCompletarPagoInicial() {
    localStorage.setItem('gym.onboarding_completado', 'true');
    await alCompletar();
  }
</script>

<div class="onboarding-shell">
  <div class="onboarding-card">
    <div class="brand-top">
      <span class="pill-ia">GYM &amp; WELLNESS PRO · COACH IA</span>
      <span class="paso-badge">Paso {paso} de {modalidadSuscripcion === 'planPago' || paso === 4 ? 4 : 3}</span>
    </div>

    {#if paso === 1}
      <h1>Personalicemos tu entrenamiento</h1>
      <p class="lead">
        Responde 4 preguntas rápidas para evaluar tu nivel físico y generar con IA tu rutina ideal.
      </p>

      <div class="preguntas-grid">
        <div class="pregunta-bloque">
          <label for="p-objetivo">1. ¿Cuál es tu objetivo principal?</label>
          <select id="p-objetivo" bind:value={objetivo}>
            <option value="Ganar masa muscular">Ganar masa muscular (Hipertrofia)</option>
            <option value="Perder grasa y tonificar">Perder grasa y tonificar</option>
            <option value="Aumentar fuerza y rendimiento">Aumentar fuerza y rendimiento</option>
            <option value="Salud general y movilidad">Salud general y movilidad</option>
          </select>
        </div>

        <div class="pregunta-bloque">
          <label for="p-exp">2. ¿Cuánto tiempo llevas entrenando constantemente?</label>
          <select id="p-exp" bind:value={experiencia}>
            <option value="Menos de 3 meses (Inicio)">Menos de 3 meses (Estoy empezando)</option>
            <option value="3 a 12 meses (Constante)">3 a 12 meses (Conozco los ejercicios básicos)</option>
            <option value="Más de 1 año (Experimentado)">Más de 1 año (Domino técnica y cargas)</option>
          </select>
        </div>

        <div class="pregunta-bloque">
          <label for="p-dias">3. ¿Cuántos días a la semana entrenarás?</label>
          <select id="p-dias" bind:value={diasSemana}>
            <option value="2 a 3 días por semana">2 a 3 días por semana</option>
            <option value="4 días por semana">4 días por semana</option>
            <option value="5 a 6 días por semana">5 a 6 días por semana</option>
          </select>
        </div>

        <div class="pregunta-bloque">
          <label for="p-equipo">4. ¿Con qué equipamiento cuentas?</label>
          <select id="p-equipo" bind:value={equipamiento}>
            <option value="Gimnasio completo">Gimnasio completo (barras, máquinas, mancuernas)</option>
            <option value="Mancuernas y banco en casa">Mancuernas y banco en casa</option>
            <option value="Solo peso corporal">Solo peso corporal / colchoneta</option>
          </select>
        </div>
      </div>

      <button type="button" class="btn-principal" onclick={procesarCuestionario} disabled={analizandoIA}>
        {analizandoIA ? 'Analizando perfil con IA...' : 'Analizar mi nivel con IA →'}
      </button>

    {:else if paso === 2}
      <div class="resultado-ia-box">
        <div class="res-header">
          <div>
            <span class="lbl-nivel">TU NIVEL ASIGNADO</span>
            <h2>Nivel {nivelDetectado}</h2>
          </div>
          <button type="button" class="btn-volver-q" onclick={() => (paso = 1)}>
            ← Cambiar respuestas
          </button>
        </div>
        <p class="rutina-texto"><strong>Recomendación IA:</strong> {rutinaIA}</p>
      </div>

      <form class="form-acceso" onsubmit={manejarAuth}>
        <div class="tabs-auth">
          <button
            type="button"
            class:activo={modoAuth === 'login'}
            onclick={() => (modoAuth = 'login')}
          >
            Iniciar Sesión
          </button>
          <button
            type="button"
            class:activo={modoAuth === 'registro'}
            onclick={() => (modoAuth = 'registro')}
          >
            Crear Cuenta Nueva
          </button>
        </div>

        {#if errorAuth}
          <p class="alerta-err">{errorAuth}</p>
        {/if}

        {#if modoAuth === 'registro'}
          <label>
            <span>Nombre y apellidos del cliente</span>
            <input type="text" placeholder="Ej. Derian Ávila" bind:value={nombre} required />
          </label>
        {/if}

        <label>
          <span>Correo electrónico</span>
          <input type="email" placeholder="tu@correo.com" bind:value={email} required />
        </label>

        <label>
          <span>Contraseña</span>
          <input type="password" placeholder="••••••••" bind:value={password} required minlength="6" />
        </label>

        <button type="submit" class="btn-principal" disabled={cargandoAuth}>
          {cargandoAuth
            ? 'Verificando cuenta...'
            : modoAuth === 'login'
              ? 'Continuar a elegir suscripción →'
              : 'Crear cuenta y elegir suscripción →'}
        </button>
      </form>

    {:else if paso === 3}
      <div class="resultado-ia-box">
        <div class="res-header">
          <div>
            <span class="lbl-nivel">SESIÓN ACTIVA · NIVEL {nivelDetectado.toUpperCase()}</span>
            <h2>Elige tu suscripción</h2>
          </div>
          <span class="user-pill">{correoAutenticado || sesionState.correo || 'Cliente conectado'}</span>
        </div>

        <p class="rutina-texto"><strong>Rutina IA asignada:</strong> {rutinaIA}</p>

        <div class="ejercicios-sugeridos">
          <span>Ejercicios recomendados para empezar hoy:</span>
          <div class="chips-ej">
            {#each ejerciciosRecomendados as ej}
              <span class="chip-ej">✓ {ej}</span>
            {/each}
          </div>
        </div>
      </div>

      {#if errorPlan}
        <p class="alerta-err">{errorPlan}</p>
      {/if}

      <div class="campo-titular-sub">
        <label for="titular-sub">Nombre y apellidos del cliente *</label>
        <input
          id="titular-sub"
          type="text"
          placeholder="Ej. Jostin Mieles / Derian Ávila"
          bind:value={nombreCliente}
          required
        />
      </div>

      <div class="opciones-suscripcion">
        <button
          type="button"
          class="card-opcion"
          class:seleccionada={modalidadSuscripcion === 'prueba3dias'}
          onclick={() => (modalidadSuscripcion = 'prueba3dias')}
        >
          <div class="opcion-top">
            <span class="badge-gratis">PRUEBA GRATUITA · $0.00</span>
            <strong>Prueba Gratis por 3 Días</strong>
          </div>
          <p>
            Acceso inmediato y activo durante 3 días a toda la biblioteca visual de ejercicios y rutinas IA sin pagar hoy.
          </p>
        </button>

        <button
          type="button"
          class="card-opcion"
          class:seleccionada={modalidadSuscripcion === 'planPago'}
          onclick={() => (modalidadSuscripcion = 'planPago')}
        >
          <div class="opcion-top">
            <span class="badge-plan">MEMBRESÍA COMPLETA</span>
            <strong>Elegir Plan Mensual / Trimestral / Anual</strong>
          </div>
          <p>
            Selecciona tu plan y pasa al método de pago seguro para activarlo al instante.
          </p>

          {#if modalidadSuscripcion === 'planPago'}
            <div class="selector-interno" onclick={(e) => e.stopPropagation()} onkeydown={(e) => e.stopPropagation()} role="presentation">
              <select bind:value={planSugeridoId} aria-label="Seleccionar plan">
                {#each planes as p}
                  <option value={p.id}>
                    Plan #{p.id} — ${p.precio} ({p.dias} días)
                  </option>
                {:else}
                  <option value={1}>Plan #1 — Básico Mensual ($29.99 / 30 días)</option>
                  <option value={2}>Plan #2 — Pro Trimestral ($49.99 / 60 días)</option>
                  <option value={3}>Plan #3 — VIP Anual ($249.99 / 365 días)</option>
                {/each}
              </select>
            </div>
          {/if}
        </button>
      </div>

      <button
        type="button"
        class="btn-principal"
        onclick={confirmarSuscripcionInicial}
        disabled={guardandoSuscripcion}
      >
        {guardandoSuscripcion
          ? 'Procesando suscripción...'
          : modalidadSuscripcion === 'prueba3dias'
            ? 'Activar 3 días gratis y entrar a la app →'
            : 'Continuar al método de pago →'}
      </button>

    {:else if paso === 4 && suscripcionCreada}
      <div class="resultado-ia-box">
        <span class="lbl-nivel">PASO FINAL · ACTIVACIÓN DE MEMBRESÍA</span>
        <h2>Completa tu pago para entrar</h2>
        <p class="rutina-texto">
          Cliente: <strong>{nombreCliente}</strong> · Suscripción <strong>#{suscripcionCreada.id}</strong> · Plan #{suscripcionCreada.plan_id} (${planElegidoObj?.precio ?? 29.99})
        </p>
      </div>

      <PagoSuscripcion
        suscripcion={suscripcionCreada}
        monto={planElegidoObj?.precio ?? 29.99}
        {cupon}
        alPagar={alCompletarPagoInicial}
      />

      <button type="button" class="btn-secundario-skip" onclick={alCompletarPagoInicial}>
        Omitir pago por ahora y entrar con suscripción Pendiente →
      </button>
    {/if}
  </div>
</div>

<style>
  .onboarding-shell {
    min-height: 85vh;
    display: grid;
    place-items: center;
    padding: 1rem;
  }
  .onboarding-card {
    width: 100%;
    max-width: 700px;
    background: rgba(18, 18, 26, 0.96);
    border: 1px solid rgba(139, 92, 246, 0.38);
    border-radius: 22px;
    padding: 2rem;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
  }
  .brand-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
  }
  .pill-ia {
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    padding: 0.28rem 0.75rem;
    border-radius: 999px;
    background: rgba(16, 185, 129, 0.16);
    color: #6ee7b7;
    border: 1px solid rgba(16, 185, 129, 0.35);
  }
  .paso-badge {
    font-size: 0.8rem;
    color: #a78bfa;
    font-weight: 700;
  }
  h1 {
    margin: 0 0 0.4rem;
    font-size: 1.75rem;
  }
  .lead {
    margin: 0 0 1.4rem;
    color: var(--text-secondary);
    font-size: 0.94rem;
  }
  .preguntas-grid {
    display: grid;
    gap: 1rem;
    margin-bottom: 1.5rem;
  }
  .pregunta-bloque,
  .campo-titular-sub {
    display: grid;
    gap: 0.4rem;
  }
  .campo-titular-sub {
    margin-bottom: 1.15rem;
  }
  .pregunta-bloque label,
  .campo-titular-sub label {
    font-size: 0.9rem;
    font-weight: 700;
    color: #e2e8f0;
  }
  select,
  input[type='text'],
  input[type='email'],
  input[type='password'] {
    width: 100%;
    padding: 0.72rem 0.95rem;
    border-radius: 11px;
    background: var(--bg-elevated);
    border: 1px solid rgba(255, 255, 255, 0.14);
    color: #fff;
    font-family: inherit;
    font-size: 0.92rem;
  }
  .btn-principal {
    width: 100%;
    padding: 0.92rem 1.25rem;
    border-radius: 12px;
    border: none;
    background: linear-gradient(135deg, #10b981, #059669);
    color: #022c22;
    font-weight: 800;
    font-size: 0.98rem;
    cursor: pointer;
    box-shadow: 0 8px 24px rgba(16, 185, 129, 0.3);
  }
  .btn-principal:disabled {
    opacity: 0.65;
    cursor: wait;
  }
  .btn-secundario-skip {
    width: 100%;
    margin-top: 0.85rem;
    padding: 0.72rem 1rem;
    border-radius: 10px;
    border: 1px solid var(--border-subtle);
    background: rgba(255, 255, 255, 0.04);
    color: var(--text-secondary);
    font-size: 0.84rem;
    font-weight: 600;
    cursor: pointer;
  }
  .resultado-ia-box {
    background: linear-gradient(135deg, rgba(124, 58, 237, 0.16), rgba(16, 185, 129, 0.1));
    border: 1px solid rgba(139, 92, 246, 0.4);
    border-radius: 16px;
    padding: 1.2rem 1.35rem;
    margin-bottom: 1.25rem;
  }
  .res-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: flex-start;
    gap: 0.75rem;
  }
  .lbl-nivel {
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #34d399;
  }
  .res-header h2,
  .resultado-ia-box h2 {
    margin: 0.1rem 0 0.5rem;
    font-size: 1.4rem;
  }
  .user-pill {
    font-size: 0.76rem;
    background: rgba(255, 255, 255, 0.08);
    padding: 0.25rem 0.65rem;
    border-radius: 999px;
    color: #cbd5e1;
  }
  .btn-volver-q {
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid var(--border-subtle);
    color: #cbd5e1;
    padding: 0.35rem 0.7rem;
    border-radius: 8px;
    font-size: 0.78rem;
    cursor: pointer;
  }
  .rutina-texto {
    margin: 0 0 0.75rem;
    font-size: 0.89rem;
    color: #e2e8f0;
  }
  .ejercicios-sugeridos span {
    display: block;
    font-size: 0.78rem;
    color: var(--text-secondary);
    margin-bottom: 0.4rem;
  }
  .chips-ej {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .chip-ej {
    font-size: 0.78rem;
    font-weight: 700;
    padding: 0.25rem 0.65rem;
    border-radius: 999px;
    background: rgba(16, 185, 129, 0.18);
    color: #6ee7b7;
  }
  .tabs-auth {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.4rem;
    background: rgba(9, 9, 13, 0.8);
    padding: 0.3rem;
    border-radius: 11px;
    margin-bottom: 1rem;
  }
  .tabs-auth button {
    padding: 0.55rem;
    border-radius: 8px;
    border: none;
    background: transparent;
    color: var(--text-secondary);
    font-weight: 700;
    cursor: pointer;
  }
  .tabs-auth button.activo {
    background: linear-gradient(135deg, #7c3aed, #4f46e5);
    color: #fff;
  }
  .form-acceso {
    display: grid;
    gap: 0.85rem;
  }
  .form-acceso label > span {
    display: block;
    font-size: 0.82rem;
    font-weight: 600;
    margin-bottom: 0.3rem;
    color: #cbd5e1;
  }
  .opciones-suscripcion {
    display: grid;
    gap: 0.85rem;
    margin-bottom: 1.25rem;
  }
  .card-opcion {
    text-align: left;
    font-family: inherit;
    color: #f8fafc;
    background: var(--bg-elevated);
    border: 2px solid var(--border-subtle);
    border-radius: 14px;
    padding: 1rem 1.15rem;
    cursor: pointer;
    transition: border-color 0.15s ease, background 0.15s ease;
  }
  .card-opcion.seleccionada {
    border-color: #10b981;
    background: rgba(16, 185, 129, 0.1);
  }
  .opcion-top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.55rem;
    margin-bottom: 0.35rem;
  }
  .badge-gratis {
    font-size: 0.68rem;
    font-weight: 800;
    background: #10b981;
    color: #022c22;
    padding: 0.2rem 0.55rem;
    border-radius: 6px;
  }
  .badge-plan {
    font-size: 0.68rem;
    font-weight: 800;
    background: rgba(139, 92, 246, 0.25);
    color: #ddd6fe;
    padding: 0.2rem 0.55rem;
    border-radius: 6px;
  }
  .card-opcion p {
    margin: 0;
    font-size: 0.84rem;
    color: var(--text-secondary);
  }
  .selector-interno {
    margin-top: 0.75rem;
  }
  .alerta-err {
    background: rgba(239, 68, 68, 0.18);
    border: 1px solid #ef4444;
    color: #fecaca;
    padding: 0.6rem 0.8rem;
    border-radius: 9px;
    font-size: 0.84rem;
    margin: 0 0 0.85rem;
  }
</style>