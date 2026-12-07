<script lang="ts">
  import { onMount } from 'svelte';

  interface Ejercicio {
    id: string;
    nombre: string;
    musculo: 'Pecho' | 'Espalda' | 'Piernas' | 'Hombros' | 'Brazos' | 'Core';
    nivel: 'Principiante' | 'Intermedio' | 'Avanzado';
    equipo: string;
    series: string;
    descansoSeg: number;
    caloriasEst: number;
    consejo: string;
    pasos: string[];
  }

  interface PerfilFitness {
    nivel: string;
    objetivo: string;
    diasSemana: string;
    equipamiento: string;
    rutinaIA: string;
    ejerciciosRecomendados: string[];
  }

  const EJERCICIOS: Ejercicio[] = [
    {
      id: 'press-banca',
      nombre: 'Press de Banca Plano con Barra',
      musculo: 'Pecho',
      nivel: 'Intermedio',
      equipo: 'Barra y Banco',
      series: '4 × 8-10 reps',
      descansoSeg: 90,
      caloriasEst: 85,
      consejo: 'Retrae escápulas y mantén los pies firmes en el suelo durante todo el empuje.',
      pasos: [
        'Acuéstate con los ojos alineados bajo la barra y agarre ligeramente más ancho que los hombros.',
        'Desciende la barra de forma controlada hasta rozar la línea media del pecho (2-3 seg).',
        'Empuja explosivamente sin despegar los glúteos ni los hombros del banco.',
      ],
    },
    {
      id: 'aperturas-inclinado',
      nombre: 'Press Inclinado con Mancuernas',
      musculo: 'Pecho',
      nivel: 'Principiante',
      equipo: 'Mancuernas',
      series: '3 × 10-12 reps',
      descansoSeg: 75,
      caloriasEst: 70,
      consejo: 'Inclina el banco a 30° para enfatizar el haz clavicular sin sobrecargar el hombro.',
      pasos: [
        'Ajusta el respaldo entre 30° y 45° y apoya la espalda alta.',
        'Baja las mancuernas abriendo ligeramente los codos a 45° respecto al torso.',
        'Junta arriba manteniendo tensión constante en el pectoral.',
      ],
    },
    {
      id: 'dominadas',
      nombre: 'Dominadas Pronas (Pull-Ups)',
      musculo: 'Espalda',
      nivel: 'Avanzado',
      equipo: 'Barra fija',
      series: '4 × 6-10 reps',
      descansoSeg: 90,
      caloriasEst: 95,
      consejo: 'Inicia el movimiento deprimiendo los hombros antes de flexionar los codos.',
      pasos: [
        'Toma la barra con agarre prono un poco más abierto que los hombros.',
        'Lleva el pecho hacia la barra evitando balancear las piernas.',
        'Desciende hasta extender casi por completo los brazos.',
      ],
    },
    {
      id: 'remo-mancuerna',
      nombre: 'Remo Unilateral con Mancuerna',
      musculo: 'Espalda',
      nivel: 'Principiante',
      equipo: 'Mancuerna y Banco',
      series: '3 × 12 reps / lado',
      descansoSeg: 60,
      caloriasEst: 65,
      consejo: 'Dirige el codo hacia la cadera en lugar de subirlo hacia el hombro.',
      pasos: [
        'Apoya una rodilla y la mano contraria sobre un banco plano manteniendo la espalda neutra.',
        'Tira de la mancuerna hacia tu cintura contrayendo el dorsal.',
        'Baja lentamente sintiendo el estiramiento completo de la espalda.',
      ],
    },
    {
      id: 'sentadilla-libre',
      nombre: 'Sentadilla Trasera con Barra',
      musculo: 'Piernas',
      nivel: 'Intermedio',
      equipo: 'Rack y Barra',
      series: '4 × 8 reps',
      descansoSeg: 120,
      caloriasEst: 120,
      consejo: 'Respira profundo hacia el abdomen (bracing) antes de iniciar cada bajada.',
      pasos: [
        'Coloca la barra sobre los trapecios y separa los pies al ancho de hombros.',
        'Flexiona cadera y rodillas simultáneamente manteniendo el torso firme.',
        'Sube empujando con toda la planta del pie hasta extender caderas.',
      ],
    },
    {
      id: 'peso-muerto-rumano',
      nombre: 'Peso Muerto Rumano con Mancuernas',
      musculo: 'Piernas',
      nivel: 'Intermedio',
      equipo: 'Mancuernas',
      series: '4 × 10 reps',
      descansoSeg: 90,
      caloriasEst: 105,
      consejo: 'Imagina que empujas una puerta hacia atrás con tus glúteos.',
      pasos: [
        'Sujeta las mancuernas frente a los muslos con rodillas semi-flexionadas.',
        'Desliza las pesas pegadas a las piernas llevando la cadera atrás hasta sentir tensión femoral.',
        'Regresa contrayendo glúteos sin hiperextender la zona lumbar.',
      ],
    },
    {
      id: 'press-militar',
      nombre: 'Press Militar con Mancuernas Sentado',
      musculo: 'Hombros',
      nivel: 'Principiante',
      equipo: 'Mancuernas y Banco',
      series: '3 × 10-12 reps',
      descansoSeg: 75,
      caloriasEst: 68,
      consejo: 'Mantén los codos ligeramente adelantados respecto al plano del cuerpo.',
      pasos: [
        'Siéntate con respaldo vertical y apoya bien la zona lumbar.',
        'Eleva las mancuernas por encima de la cabeza sin chocarlas arriba.',
        'Desciende hasta que las pesas queden a la altura de las orejas.',
      ],
    },
    {
      id: 'curl-biceps-martillo',
      nombre: 'Curl Martillo Alterno + Fondos en Banco',
      musculo: 'Brazos',
      nivel: 'Principiante',
      equipo: 'Mancuernas',
      series: '3 × 12 reps',
      descansoSeg: 60,
      caloriasEst: 55,
      consejo: 'Bloquea los codos pegados a los costados para evitar impulso con la espalda.',
      pasos: [
        'Sujeta las mancuernas con agarre neutro (palmas enfrentadas).',
        'Sube una mancuerna apretando el bíceps y braquial durante 1 segundo.',
        'Alterna de brazo manteniendo postura erguida.',
      ],
    },
    {
      id: 'plancha-abdominal',
      nombre: 'Plancha Isométrica + Dead Bug',
      musculo: 'Core',
      nivel: 'Principiante',
      equipo: 'Colchoneta',
      series: '3 × 45 seg',
      descansoSeg: 45,
      caloriasEst: 45,
      consejo: 'Aprieta glúteos y lleva el ombligo hacia adentro para proteger la zona lumbar.',
      pasos: [
        'Apoya los antebrazos alineados justo debajo de los hombros.',
        'Forma una línea recta desde la cabeza hasta los talones.',
        'Mantén la respiración fluida durante toda la serie.',
      ],
    },
  ];

  const GRUPOS = ['Todos', 'Pecho', 'Espalda', 'Piernas', 'Hombros', 'Brazos', 'Core'] as const;

  let perfilIA = $state<PerfilFitness | null>(null);
  let soloRecomendadosIA = $state(false);
  let grupoActivo = $state<(typeof GRUPOS)[number]>('Todos');
  let busqueda = $state('');
  let nivelFiltro = $state('Todos');
  let seleccionado = $state<Ejercicio | null>(EJERCICIOS[0]);
  let completados = $state<string[]>([]);

  let segundosRestantes = $state(0);
  let temporizadorActivo = $state(false);
  let intervaloId: ReturnType<typeof setInterval> | null = null;

  onMount(() => {
    try {
      const guardado = localStorage.getItem('gym.perfil_fitness');
      if (guardado) {
        perfilIA = JSON.parse(guardado) as PerfilFitness;
        const primeroRec = EJERCICIOS.find((e) =>
          perfilIA?.ejerciciosRecomendados?.includes(e.nombre)
        );
        if (primeroRec) {
          seleccionado = primeroRec;
        }
      }
    } catch {
      perfilIA = null;
    }
  });

  function esRecomendadoIA(nombreEjercicio: string): boolean {
    return Boolean(perfilIA?.ejerciciosRecomendados?.includes(nombreEjercicio));
  }

  let filtrados = $derived(
    EJERCICIOS.filter((ej) => {
      if (soloRecomendadosIA && !esRecomendadoIA(ej.nombre)) return false;
      const coincideGrupo = grupoActivo === 'Todos' || ej.musculo === grupoActivo;
      const coincideNivel = nivelFiltro === 'Todos' || ej.nivel === nivelFiltro;
      const q = busqueda.trim().toLowerCase();
      const coincideTexto =
        !q ||
        ej.nombre.toLowerCase().includes(q) ||
        ej.musculo.toLowerCase().includes(q) ||
        ej.equipo.toLowerCase().includes(q);
      return coincideGrupo && coincideNivel && coincideTexto;
    })
  );

  let caloriasQuemadas = $derived(
    EJERCICIOS.filter((e) => completados.includes(e.id)).reduce((acc, e) => acc + e.caloriasEst, 0)
  );

  function alternarCompletado(id: string) {
    if (completados.includes(id)) {
      completados = completados.filter((item) => item !== id);
    } else {
      completados = [...completados, id];
    }
  }

  function iniciarDescanso(segundos: number) {
    if (intervaloId) clearInterval(intervaloId);
    segundosRestantes = segundos;
    temporizadorActivo = true;
    intervaloId = setInterval(() => {
      if (segundosRestantes <= 1) {
        segundosRestantes = 0;
        temporizadorActivo = false;
        if (intervaloId) clearInterval(intervaloId);
      } else {
        segundosRestantes -= 1;
      }
    }, 1000);
  }

  function detenerDescanso() {
    if (intervaloId) clearInterval(intervaloId);
    temporizadorActivo = false;
    segundosRestantes = 0;
  }
</script>

<section class="fitia-wrapper" aria-labelledby="titulo-ejercicios">
  {#if perfilIA}
    <div class="perfil-ia-banner">
      <div class="perfil-ia-info">
        <span class="badge-ia-activo">★ TU PLAN IA ACTIVO · NIVEL {perfilIA.nivel.toUpperCase()}</span>
        <h3>Objetivo: {perfilIA.objetivo} ({perfilIA.diasSemana})</h3>
        <p>{perfilIA.rutinaIA}</p>
      </div>
      <div class="perfil-ia-acciones">
        <button
          type="button"
          class="btn-filtro-ia"
          class:activo={soloRecomendadosIA}
          onclick={() => (soloRecomendadosIA = !soloRecomendadosIA)}
        >
          {soloRecomendadosIA ? '✓ Mostrando mi rutina IA' : '★ Ver solo mis ejercicios IA'}
        </button>
        <a href="#/registro" class="link-recalcular">Actualizar test IA</a>
      </div>
    </div>
  {/if}

  <div class="fitia-header-card">
    <div>
      <span class="eyebrow">ENTRENAMIENTO INTELIGENTE · BIBLIOTECA TÉCNICA</span>
      <h2 id="titulo-ejercicios">Guía de Ejercicios y Ejecución</h2>
      <p class="sub">
        Explora movimientos por grupo muscular, controla tus descansos y marca tu sesión del día.
      </p>
    </div>

    <div class="resumen-sesion">
      <div class="metrica-box">
        <span class="metrica-num">{completados.length}/{EJERCICIOS.length}</span>
        <span class="metrica-lbl">Completados</span>
      </div>
      <div class="metrica-box metrica-verde">
        <span class="metrica-num">{caloriasQuemadas} kcal</span>
        <span class="metrica-lbl">Gasto estimado</span>
      </div>
    </div>
  </div>

  <div class="barra-controles">
    <div class="pills-musculos" role="tablist" aria-label="Filtrar por grupo muscular">
      {#each GRUPOS as grupo}
        <button
          type="button"
          class="pill-musculo"
          class:activo={grupoActivo === grupo}
          onclick={() => (grupoActivo = grupo)}
        >
          {grupo}
        </button>
      {/each}
    </div>

    <div class="inputs-filtro">
      <input
        type="search"
        placeholder="Buscar ejercicio o equipo..."
        bind:value={busqueda}
        aria-label="Buscar ejercicio"
      />
      <select bind:value={nivelFiltro} aria-label="Filtrar por nivel">
        <option value="Todos">Todos los niveles</option>
        <option value="Principiante">Principiante</option>
        <option value="Intermedio">Intermedio</option>
        <option value="Avanzado">Avanzado</option>
      </select>
    </div>
  </div>

  <div class="fitia-grid">
    <div class="lista-ejercicios">
      {#each filtrados as ej}
        {@const hecho = completados.includes(ej.id)}
        {@const recomendado = esRecomendadoIA(ej.nombre)}
        <article
          class="card-ejercicio"
          class:seleccionado={seleccionado?.id === ej.id}
          class:hecho
        >
          <button
            type="button"
            class="btn-seleccionar"
            onclick={() => (seleccionado = ej)}
          >
            <div class="top-card">
              <span class="tag-musculo">{ej.musculo}</span>
              <span class="tag-nivel nivel-{ej.nivel.toLowerCase()}">{ej.nivel}</span>
              {#if recomendado}
                <span class="tag-ia-rec">★ Recomendado IA</span>
              {/if}
            </div>
            <h3>{ej.nombre}</h3>
            <p class="meta-ej">
              <span>{ej.series}</span> · <span>{ej.equipo}</span> · <span>~{ej.caloriasEst} kcal</span>
            </p>
          </button>

          <button
            type="button"
            class="btn-check"
            class:marcado={hecho}
            onclick={() => alternarCompletado(ej.id)}
            aria-label={hecho ? 'Desmarcar ejercicio' : 'Marcar ejercicio como completado'}
          >
            {hecho ? '✓ Hecho' : '+ Marcar'}
          </button>
        </article>
      {:else}
        <p class="vacio">No hay ejercicios que coincidan con tu búsqueda.</p>
      {/each}
    </div>

    {#if seleccionado}
      <aside class="panel-detalle" aria-label="Ficha técnica del ejercicio">
        <div class="detalle-top">
          <span class="tag-musculo">{seleccionado.musculo}</span>
          <span class="badge-equipo">{seleccionado.equipo}</span>
        </div>

        <h3>{seleccionado.nombre}</h3>

        <div class="chips-dosificacion">
          <div>
            <span>Dosificación</span>
            <strong>{seleccionado.series}</strong>
          </div>
          <div>
            <span>Descanso</span>
            <strong>{seleccionado.descansoSeg} seg</strong>
          </div>
          <div>
            <span>Gasto</span>
            <strong>{seleccionado.caloriasEst} kcal</strong>
          </div>
        </div>

        <div class="caja-consejo">
          <strong>Tip de biomecánica:</strong>
          <p>{seleccionado.consejo}</p>
        </div>

        <h4>Técnica paso a paso</h4>
        <ol class="lista-pasos">
          {#each seleccionado.pasos as paso}
            <li>{paso}</li>
          {/each}
        </ol>

        <div class="timer-card">
          <div>
            <span class="timer-titulo">Temporizador de descanso</span>
            <strong class="timer-reloj">
              {temporizadorActivo ? `${segundosRestantes}s` : `${seleccionado.descansoSeg}s`}
            </strong>
          </div>
          <div class="timer-botones">
            {#if !temporizadorActivo}
              <button
                type="button"
                class="btn-timer-iniciar"
                onclick={() => iniciarDescanso(seleccionado!.descansoSeg)}
              >
                Iniciar descanso
              </button>
            {:else}
              <button type="button" class="btn-timer-parar" onclick={detenerDescanso}>
                Detener
              </button>
            {/if}
          </div>
        </div>
      </aside>
    {/if}
  </div>
</section>

<style>
  .fitia-wrapper {
    display: grid;
    gap: 1.25rem;
  }
  .perfil-ia-banner {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding: 1.35rem 1.6rem;
    border-radius: 18px;
    background: linear-gradient(135deg, rgba(124, 58, 237, 0.2), rgba(16, 185, 129, 0.14));
    border: 1px solid rgba(139, 92, 246, 0.45);
  }
  .perfil-ia-info {
    max-width: 680px;
  }
  .badge-ia-activo {
    display: inline-block;
    font-size: 0.7rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    padding: 0.22rem 0.65rem;
    border-radius: 999px;
    background: rgba(16, 185, 129, 0.2);
    color: #6ee7b7;
    margin-bottom: 0.35rem;
  }
  .perfil-ia-info h3 {
    margin: 0 0 0.25rem;
    font-size: 1.15rem;
  }
  .perfil-ia-info p {
    margin: 0;
    font-size: 0.86rem;
    color: #cbd5e1;
  }
  .perfil-ia-acciones {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 0.45rem;
  }
  .btn-filtro-ia {
    padding: 0.55rem 0.95rem;
    border-radius: 10px;
    border: 1px solid rgba(16, 185, 129, 0.45);
    background: rgba(16, 185, 129, 0.14);
    color: #6ee7b7;
    font-weight: 700;
    font-size: 0.82rem;
    cursor: pointer;
  }
  .btn-filtro-ia.activo {
    background: #10b981;
    color: #022c22;
  }
  .link-recalcular {
    font-size: 0.78rem;
    color: #c4b5fd;
    text-decoration: underline;
  }
  .tag-ia-rec {
    font-size: 0.7rem;
    font-weight: 800;
    padding: 0.18rem 0.55rem;
    border-radius: 6px;
    background: rgba(124, 58, 237, 0.28);
    color: #e9d5ff;
    border: 1px solid rgba(167, 139, 250, 0.4);
  }
  .fitia-header-card {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 1.25rem;
    padding: 1.5rem 1.75rem;
    border-radius: 18px;
    background: linear-gradient(135deg, rgba(22, 22, 34, 0.95), rgba(14, 14, 22, 0.92));
    border: 1px solid rgba(16, 185, 129, 0.28);
  }
  .eyebrow {
    display: inline-block;
    font-size: 0.72rem;
    font-weight: 800;
    letter-spacing: 0.09em;
    color: #34d399;
    margin-bottom: 0.25rem;
  }
  .fitia-header-card h2 {
    margin: 0;
    font-size: 1.45rem;
  }
  .sub {
    margin: 0.25rem 0 0;
    color: var(--text-secondary);
    font-size: 0.9rem;
  }
  .resumen-sesion {
    display: flex;
    gap: 0.75rem;
  }
  .metrica-box {
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--border-subtle);
    padding: 0.75rem 1.1rem;
    border-radius: 14px;
    text-align: center;
    min-width: 112px;
  }
  .metrica-verde {
    border-color: rgba(16, 185, 129, 0.4);
    background: rgba(16, 185, 129, 0.1);
  }
  .metrica-num {
    display: block;
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-size: 1.25rem;
    font-weight: 800;
    color: #ffffff;
  }
  .metrica-lbl {
    font-size: 0.74rem;
    color: var(--text-secondary);
  }
  .barra-controles {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 0.85rem;
    background: var(--bg-surface);
    padding: 1rem 1.2rem;
    border-radius: 14px;
    border: 1px solid var(--border-subtle);
  }
  .pills-musculos {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
  }
  .pill-musculo {
    padding: 0.42rem 0.85rem;
    border-radius: 999px;
    border: 1px solid var(--border-subtle);
    background: rgba(255, 255, 255, 0.04);
    color: #cbd5e1;
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .pill-musculo:hover {
    background: rgba(255, 255, 255, 0.1);
  }
  .pill-musculo.activo {
    background: linear-gradient(135deg, #10b981, #059669);
    color: #022c22;
    font-weight: 800;
    border-color: transparent;
  }
  .inputs-filtro {
    display: flex;
    flex-wrap: wrap;
    gap: 0.55rem;
  }
  .inputs-filtro input,
  .inputs-filtro select {
    padding: 0.52rem 0.85rem;
    border-radius: 10px;
    background: var(--bg-elevated);
    border: 1px solid rgba(255, 255, 255, 0.12);
    color: #fff;
    font-family: inherit;
    font-size: 0.85rem;
  }
  .fitia-grid {
    display: grid;
    grid-template-columns: 1.25fr 0.95fr;
    gap: 1.25rem;
    align-items: start;
  }
  @media (max-width: 860px) {
    .fitia-grid {
      grid-template-columns: 1fr;
    }
  }
  .lista-ejercicios {
    display: grid;
    gap: 0.75rem;
  }
  .card-ejercicio {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.85rem;
    padding: 1rem 1.15rem;
    border-radius: 14px;
    background: var(--bg-surface);
    border: 1px solid var(--border-subtle);
    transition: border-color 0.15s ease, transform 0.15s ease;
  }
  .card-ejercicio:hover {
    border-color: rgba(139, 92, 246, 0.45);
    transform: translateY(-1px);
  }
  .card-ejercicio.seleccionado {
    border-color: #8b5cf6;
    background: rgba(124, 58, 237, 0.12);
  }
  .card-ejercicio.hecho {
    border-color: rgba(16, 185, 129, 0.45);
  }
  .btn-seleccionar {
    background: none;
    border: none;
    color: inherit;
    text-align: left;
    cursor: pointer;
    flex: 1;
    padding: 0;
    font-family: inherit;
  }
  .top-card {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.45rem;
    margin-bottom: 0.35rem;
  }
  .tag-musculo {
    font-size: 0.72rem;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: 0.05em;
    padding: 0.18rem 0.6rem;
    border-radius: 6px;
    background: rgba(139, 92, 246, 0.2);
    color: #ddd6fe;
  }
  .tag-nivel {
    font-size: 0.72rem;
    font-weight: 700;
    padding: 0.18rem 0.55rem;
    border-radius: 6px;
  }
  .nivel-principiante {
    background: rgba(16, 185, 129, 0.16);
    color: #6ee7b7;
  }
  .nivel-intermedio {
    background: rgba(245, 158, 11, 0.16);
    color: #fcd34d;
  }
  .nivel-avanzado {
    background: rgba(239, 68, 68, 0.16);
    color: #fca5a5;
  }
  .card-ejercicio h3 {
    margin: 0;
    font-size: 1.02rem;
  }
  .meta-ej {
    margin: 0.3rem 0 0;
    font-size: 0.82rem;
    color: var(--text-secondary);
  }
  .btn-check {
    padding: 0.5rem 0.85rem;
    border-radius: 10px;
    border: 1px solid rgba(255, 255, 255, 0.15);
    background: rgba(255, 255, 255, 0.06);
    color: #e2e8f0;
    font-weight: 700;
    font-size: 0.8rem;
    cursor: pointer;
    white-space: nowrap;
  }
  .btn-check.marcado {
    background: #10b981;
    color: #022c22;
    border-color: transparent;
  }
  .panel-detalle {
    position: sticky;
    top: 5.5rem;
    background: var(--bg-surface);
    border: 1px solid rgba(139, 92, 246, 0.35);
    border-radius: 18px;
    padding: 1.5rem;
    display: grid;
    gap: 1rem;
  }
  .detalle-top {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .badge-equipo {
    font-size: 0.78rem;
    color: var(--text-secondary);
    font-weight: 600;
  }
  .panel-detalle h3 {
    margin: 0;
    font-size: 1.28rem;
  }
  .chips-dosificacion {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 0.6rem;
  }
  .chips-dosificacion div {
    background: var(--bg-elevated);
    border: 1px solid var(--border-subtle);
    border-radius: 10px;
    padding: 0.65rem;
    text-align: center;
  }
  .chips-dosificacion span {
    display: block;
    font-size: 0.72rem;
    color: var(--text-secondary);
  }
  .chips-dosificacion strong {
    font-size: 0.92rem;
    color: #fff;
  }
  .caja-consejo {
    background: rgba(16, 185, 129, 0.1);
    border-left: 3px solid #10b981;
    padding: 0.75rem 0.95rem;
    border-radius: 8px;
    font-size: 0.86rem;
    color: #d1fae5;
  }
  .caja-consejo p {
    margin: 0.25rem 0 0;
  }
  .panel-detalle h4 {
    margin: 0;
    font-size: 0.95rem;
  }
  .lista-pasos {
    margin: 0;
    padding-left: 1.2rem;
    display: grid;
    gap: 0.55rem;
    font-size: 0.88rem;
    color: #cbd5e1;
  }
  .timer-card {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    background: var(--bg-elevated);
    border: 1px solid rgba(139, 92, 246, 0.35);
    padding: 0.85rem 1rem;
    border-radius: 12px;
  }
  .timer-titulo {
    display: block;
    font-size: 0.74rem;
    color: var(--text-secondary);
  }
  .timer-reloj {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-size: 1.45rem;
    color: #a78bfa;
  }
  .btn-timer-iniciar {
    padding: 0.55rem 0.95rem;
    border-radius: 9px;
    border: none;
    background: linear-gradient(135deg, #8b5cf6, #6d28d9);
    color: #fff;
    font-weight: 700;
    cursor: pointer;
  }
  .btn-timer-parar {
    padding: 0.55rem 0.95rem;
    border-radius: 9px;
    border: 1px solid #ef4444;
    background: rgba(239, 68, 68, 0.18);
    color: #fecaca;
    font-weight: 700;
    cursor: pointer;
  }
  .vacio {
    color: var(--text-secondary);
    padding: 1rem;
  }
</style>