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
    tipoAnimacion: 'empuje' | 'tiron' | 'sentadilla' | 'hombro' | 'biceps' | 'plancha';
    consejo: string;
    pasos: string[];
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
      tipoAnimacion: 'empuje',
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
      tipoAnimacion: 'empuje',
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
      tipoAnimacion: 'tiron',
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
      tipoAnimacion: 'tiron',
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
      tipoAnimacion: 'sentadilla',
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
      tipoAnimacion: 'sentadilla',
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
      tipoAnimacion: 'hombro',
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
      tipoAnimacion: 'biceps',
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
      tipoAnimacion: 'plancha',
      consejo: 'Aprieta glúteos y lleva el ombligo hacia adentro para proteger la zona lumbar.',
      pasos: [
        'Apoya los antebrazos alineados justo debajo de los hombros.',
        'Forma una línea recta desde la cabeza hasta los talones.',
        'Mantén la respiración fluida durante toda la serie.',
      ],
    },
  ];

  const GRUPOS = ['Todos', 'Pecho', 'Espalda', 'Piernas', 'Hombros', 'Brazos', 'Core'] as const;

  let grupoActivo = $state<(typeof GRUPOS)[number]>('Todos');
  let busqueda = $state('');
  let nivelFiltro = $state('Todos');
  let seleccionado = $state<Ejercicio | null>(EJERCICIOS[0]);
  let completados = $state<string[]>([]);
  let recomendadosIA = $state<string[]>([]);
  let nivelUsuario = $state('');

  let segundosRestantes = $state(0);
  let temporizadorActivo = $state(false);
  let intervaloId: ReturnType<typeof setInterval> | null = null;

  onMount(() => {
    try {
      const raw = localStorage.getItem('gym.perfil_fitness');
      if (raw) {
        const perfil = JSON.parse(raw);
        if (perfil.nivel) {
          nivelUsuario = perfil.nivel;
          nivelFiltro = perfil.nivel;
        }
        if (Array.isArray(perfil.ejerciciosRecomendados)) {
          recomendadosIA = perfil.ejerciciosRecomendados;
        }
      }
    } catch {
      // Ignorar si no existe perfil previo
    }
  });

  let filtrados = $derived(
    EJERCICIOS.filter((ej) => {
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
  <div class="fitia-header-card">
    <div>
      <span class="eyebrow">
        {nivelUsuario ? `RUTINA ADAPTADA · NIVEL ${nivelUsuario.toUpperCase()}` : 'ENTRENAMIENTO INTELIGENTE · BIBLIOTECA TÉCNICA'}
      </span>
      <h2 id="titulo-ejercicios">Guía Visual de Ejercicios y Ejecución</h2>
      <p class="sub">
        Selecciona cualquier ejercicio para ver su demostración visual animada, biomecánica y cronómetro.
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
        {@const esRecomendado = recomendadosIA.includes(ej.nombre)}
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
              {#if esRecomendado}
                <span class="tag-ia">★ IA</span>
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
          >
            {hecho ? '✓ Hecho' : '+ Marcar'}
          </button>
        </article>
      {:else}
        <p class="vacio">No hay ejercicios con ese filtro. Prueba cambiar el nivel arriba.</p>
      {/each}
    </div>

    {#if seleccionado}
      <aside class="panel-detalle" aria-label="Ficha técnica del ejercicio">
        <div class="detalle-top">
          <span class="tag-musculo">{seleccionado.musculo}</span>
          <span class="badge-equipo">{seleccionado.equipo}</span>
        </div>

        <h3>{seleccionado.nombre}</h3>

        <!-- DEMOSTRACIÓN VISUAL ANIMADA DE CÓMO HACER EL EJERCICIO -->
        <div class="visor-demo" aria-label="Demostración visual de movimiento">
          <span class="demo-badge">DEMOSTRACIÓN DE MOVIMIENTO EN VIVO</span>
          <svg viewBox="0 0 260 150" class="svg-demo">
            <!-- Suelo / Banco base -->
            <line x1="20" y1="132" x2="240" y2="132" stroke="rgba(255,255,255,0.2)" stroke-width="2" />

            {#if seleccionado.tipoAnimacion === 'sentadilla'}
              <!-- Figura animada haciendo sentadilla -->
              <g class="anim-sentadilla">
                <circle cx="130" cy="36" r="10" fill="#a78bfa" />
                <line x1="130" y1="48" x2="130" y2="85" stroke="#f8fafc" stroke-width="5" stroke-linecap="round" />
                <!-- Barra sobre hombros -->
                <line x1="90" y1="52" x2="170" y2="52" stroke="#10b981" stroke-width="4" stroke-linecap="round" />
                <circle cx="88" cy="52" r="6" fill="#10b981" />
                <circle cx="172" cy="52" r="6" fill="#10b981" />
              </g>
              <!-- Piernas -->
              <polyline points="116,130 112,102 130,85 148,102 144,130" fill="none" stroke="#34d399" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
            {:else if seleccionado.tipoAnimacion === 'empuje'}
              <!-- Banco -->
              <rect x="65" y="102" width="130" height="8" rx="4" fill="#475569" />
              <line x1="85" y1="110" x2="85" y2="132" stroke="#475569" stroke-width="5" />
              <line x1="175" y1="110" x2="175" y2="132" stroke="#475569" stroke-width="5" />
              <!-- Cuerpo acostado -->
              <circle cx="78" cy="92" r="9" fill="#a78bfa" />
              <line x1="90" y1="96" x2="172" y2="96" stroke="#f8fafc" stroke-width="6" stroke-linecap="round" />
              <!-- Barra subiendo y bajando -->
              <g class="anim-empuje">
                <line x1="125" y1="94" x2="125" y2="54" stroke="#34d399" stroke-width="4" />
                <line x1="95" y1="54" x2="155" y2="54" stroke="#10b981" stroke-width="4" stroke-linecap="round" />
                <circle cx="95" cy="54" r="6" fill="#10b981" />
                <circle cx="155" cy="54" r="6" fill="#10b981" />
              </g>
            {:else if seleccionado.tipoAnimacion === 'tiron'}
              <!-- Barra superior -->
              <line x1="60" y1="22" x2="200" y2="22" stroke="#64748b" stroke-width="5" stroke-linecap="round" />
              <g class="anim-tiron">
                <circle cx="130" cy="56" r="9" fill="#a78bfa" />
                <line x1="130" y1="67" x2="130" y2="108" stroke="#f8fafc" stroke-width="5" stroke-linecap="round" />
                <polyline points="105,24 115,55 130,68 145,55 155,24" fill="none" stroke="#10b981" stroke-width="4" stroke-linecap="round" />
              </g>
            {:else if seleccionado.tipoAnimacion === 'plancha'}
              <!-- Colchoneta -->
              <rect x="45" y="126" width="170" height="5" rx="2" fill="#334155" />
              <g class="anim-plancha">
                <circle cx="72" cy="95" r="9" fill="#a78bfa" />
                <line x1="82" y1="98" x2="188" y2="116" stroke="#10b981" stroke-width="6" stroke-linecap="round" />
                <polyline points="85,100 85,125 102,125" fill="none" stroke="#f8fafc" stroke-width="4" stroke-linecap="round" />
              </g>
            {:else}
              <!-- Press hombro / Curl bíceps -->
              <circle cx="130" cy="38" r="10" fill="#a78bfa" />
              <line x1="130" y1="50" x2="130" y2="105" stroke="#f8fafc" stroke-width="5" stroke-linecap="round" />
              <line x1="130" y1="105" x2="118" y2="132" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round" />
              <line x1="130" y1="105" x2="142" y2="132" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round" />
              <g class="anim-empuje">
                <polyline points="102,62 112,72 148,72 158,62" fill="none" stroke="#34d399" stroke-width="4" stroke-linecap="round" />
                <circle cx="100" cy="58" r="6" fill="#10b981" />
                <circle cx="160" cy="58" r="6" fill="#10b981" />
              </g>
            {/if}
          </svg>
          <span class="demo-hint">Mantén el ritmo controlado: 2s fase excéntrica · 1s empuje/tracción</span>
        </div>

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

        <h4>Cómo hacerlo paso a paso</h4>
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
    grid-template-columns: 1.2fr 1fr;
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
    align-items: center;
    gap: 0.45rem;
    margin-bottom: 0.35rem;
  }
  .tag-musculo {
    font-size: 0.72rem;
    font-weight: 800;
    text-transform: uppercase;
    padding: 0.18rem 0.6rem;
    border-radius: 6px;
    background: rgba(139, 92, 246, 0.2);
    color: #ddd6fe;
  }
  .tag-ia {
    font-size: 0.7rem;
    font-weight: 800;
    padding: 0.16rem 0.5rem;
    border-radius: 6px;
    background: rgba(16, 185, 129, 0.22);
    color: #6ee7b7;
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
    padding: 1.4rem;
    display: grid;
    gap: 0.9rem;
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
    font-size: 1.25rem;
  }
  .visor-demo {
    background: radial-gradient(circle at center, rgba(124, 58, 237, 0.18), rgba(9, 9, 14, 0.95));
    border: 1px solid rgba(16, 185, 129, 0.35);
    border-radius: 14px;
    padding: 0.75rem;
    text-align: center;
  }
  .demo-badge {
    display: inline-block;
    font-size: 0.66rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #34d399;
    margin-bottom: 0.35rem;
  }
  .svg-demo {
    width: 100%;
    max-height: 140px;
    display: block;
  }
  .demo-hint {
    display: block;
    font-size: 0.74rem;
    color: var(--text-secondary);
    margin-top: 0.25rem;
  }
  @keyframes moverVertical {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(18px); }
  }
  @keyframes moverSubir {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-16px); }
  }
  @keyframes pulsoCore {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.75; }
  }
  .anim-sentadilla,
  .anim-empuje {
    animation: moverVertical 2.4s ease-in-out infinite;
  }
  .anim-tiron {
    animation: moverSubir 2.4s ease-in-out infinite;
  }
  .anim-plancha {
    animation: pulsoCore 2s ease-in-out infinite;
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
    padding: 0.6rem;
    text-align: center;
  }
  .chips-dosificacion span {
    display: block;
    font-size: 0.72rem;
    color: var(--text-secondary);
  }
  .chips-dosificacion strong {
    font-size: 0.9rem;
    color: #fff;
  }
  .caja-consejo {
    background: rgba(16, 185, 129, 0.1);
    border-left: 3px solid #10b981;
    padding: 0.7rem 0.9rem;
    border-radius: 8px;
    font-size: 0.85rem;
    color: #d1fae5;
  }
  .caja-consejo p {
    margin: 0.2rem 0 0;
  }
  .panel-detalle h4 {
    margin: 0;
    font-size: 0.94rem;
  }
  .lista-pasos {
    margin: 0;
    padding-left: 1.2rem;
    display: grid;
    gap: 0.5rem;
    font-size: 0.86rem;
    color: #cbd5e1;
  }
  .timer-card {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 0.75rem;
    background: var(--bg-elevated);
    border: 1px solid rgba(139, 92, 246, 0.35);
    padding: 0.8rem 1rem;
    border-radius: 12px;
  }
  .timer-titulo {
    display: block;
    font-size: 0.74rem;
    color: var(--text-secondary);
  }
  .timer-reloj {
    font-family: 'Plus Jakarta Sans', sans-serif;
    font-size: 1.4rem;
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