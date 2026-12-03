<script lang="ts">
  import { pedirPropuesta, aBase64, achicarFoto, type PropuestaIA } from '../asistente';
  import { sesionState } from '../lib/sesion.svelte';

  let {
    onProponer
  }: {
    onProponer: (propuesta: PropuestaIA) => void;
  } = $props();

  let textoLibre = $state('');
  let archivoFoto = $state<File | null>(null);
  let audioBlob = $state<Blob | null>(null);
  let grabando = $state(false);
  let cargando = $state(false);
  let aviso = $state('');

  let grabadora: MediaRecorder | null = null;
  let fragmentos: BlobPart[] = [];

  async function alternarAudio() {
    if (grabando && grabadora) {
      grabadora.stop();
      grabando = false;
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      fragmentos = [];
      grabadora = new MediaRecorder(stream);
      grabadora.ondataavailable = (e) => {
        if (e.data.size > 0) fragmentos.push(e.data);
      };
      grabadora.onstop = () => {
        audioBlob = new Blob(fragmentos, { type: grabadora?.mimeType || 'audio/webm' });
        stream.getTracks().forEach((t) => t.stop());
        aviso = 'Audio listo para analizar.';
      };
      grabadora.start();
      grabando = true;
      aviso = 'Grabando audio... pulse de nuevo para detener.';
    } catch {
      aviso = 'No se pudo usar el micrófono. Escriba su solicitud o llene a mano.';
    }
  }

  async function consultarIA() {
    if (!sesionState.autenticado) {
      aviso = 'Inicie sesión primero para usar el asistente con IA.';
      return;
    }

    cargando = true;
    aviso = 'Consultando al asistente con IA...';

    try {
      const payload: {
        text?: string;
        imageBase64?: string;
        imageMime?: string;
        audioBase64?: string;
        audioMime?: string;
      } = {};

      if (textoLibre.trim()) {
        payload.text = textoLibre.trim();
      }
      if (archivoFoto) {
        const foto = await achicarFoto(archivoFoto);
        payload.imageBase64 = foto.base64;
        payload.imageMime = foto.mime;
      }
      if (audioBlob) {
        payload.audioBase64 = await aBase64(audioBlob);
        payload.audioMime = audioBlob.type || 'audio/webm';
      }

      const propuesta = await pedirPropuesta(payload);
      onProponer(propuesta);
      aviso =
        'El asistente llenó: Plan, Estado y Rutina sugerida. Revise y corrija lo que haga falta. Nada se guarda hasta que pulse «Registrar suscripción».';
    } catch {
      aviso = 'El asistente no está disponible ahora. Llene el formulario a mano: funciona igual.';
    } finally {
      cargando = false;
    }
  }
</script>

<section class="caja-ia" aria-labelledby="titulo-ia">
  <h3 id="titulo-ia">Asistente con IA (propone datos, no guarda solo)</h3>
  <p class="nota-ia">
    Describa qué plan o entrenamiento busca, suba una foto de su ficha o dicte un audio.
    Consulte nuestro <a href="#/privacidad">Aviso de privacidad</a> sobre el uso de IA.
  </p>

  <div class="campo-ia">
    <label for="ia-texto">Con sus palabras</label>
    <textarea
      id="ia-texto"
      rows="2"
      bind:value={textoLibre}
      placeholder="Ej. Quiero el plan trimestral para ganar masa muscular, lo dejo pendiente de pago"
      disabled={cargando}
    ></textarea>
  </div>

  <div class="controles-ia">
    <label class="btn-secundario" for="ia-foto">
      {archivoFoto ? `Foto: ${archivoFoto.name}` : 'Una foto'}
      <input
        id="ia-foto"
        type="file"
        accept="image/*"
        capture="environment"
        class="oculto"
        disabled={cargando}
        onchange={(e) => {
          const files = (e.target as HTMLInputElement).files;
          archivoFoto = files?.[0] ?? null;
        }}
      />
    </label>

    <button
      type="button"
      class="btn-secundario"
      aria-pressed={grabando}
      disabled={cargando}
      onclick={alternarAudio}
    >
      {grabando ? 'Detener audio' : audioBlob ? 'Audio grabado (rehacer)' : 'Grabar un audio'}
    </button>

    <button
      type="button"
      class="btn-ia"
      disabled={cargando}
      onclick={consultarIA}
    >
      {cargando ? 'Analizando...' : 'Proponer con IA'}
    </button>
  </div>

  {#if aviso}
    <p role="status" class="aviso-ia">{aviso}</p>
  {/if}
</section>

<style>
  .caja-ia {
    background: #1e1b4b;
    border: 1px solid #6366f1;
    border-radius: 8px;
    padding: 1rem;
    margin-bottom: 1.5rem;
    color: #eef2ff;
  }
  h3 {
    margin: 0 0 0.4rem 0;
    font-size: 1.05rem;
    color: #c7d2fe;
  }
  .nota-ia {
    font-size: 0.85rem;
    margin: 0 0 0.8rem 0;
    color: #cbd5e1;
  }
  .nota-ia a {
    color: #a5b4fc;
    text-decoration: underline;
  }
  .campo-ia {
    display: flex;
    flex-direction: column;
    margin-bottom: 0.75rem;
  }
  label {
    font-weight: bold;
    font-size: 0.9rem;
    margin-bottom: 0.3rem;
  }
  textarea {
    background: #0f172a;
    color: #ffffff;
    border: 1px solid #475569;
    border-radius: 4px;
    padding: 0.5rem;
    font-family: inherit;
    font-size: 0.95rem;
  }
  .controles-ia {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: center;
  }
  .oculto {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip: rect(0 0 0 0);
  }
  .btn-secundario {
    background: #334155;
    color: #f8fafc;
    padding: 0.5rem 0.85rem;
    border-radius: 5px;
    border: 1px solid #64748b;
    cursor: pointer;
    font-size: 0.9rem;
    font-weight: bold;
    margin: 0;
  }
  .btn-ia {
    background: #4f46e5;
    color: #ffffff;
    padding: 0.55rem 1rem;
    border-radius: 5px;
    border: none;
    cursor: pointer;
    font-size: 0.9rem;
    font-weight: bold;
  }
  .btn-ia:disabled,
  .btn-secundario:disabled {
    opacity: 0.6;
    cursor: not-allowed;
  }
  .aviso-ia {
    margin: 0.75rem 0 0 0;
    padding: 0.65rem;
    background: #0f172a;
    border-left: 4px solid #818cf8;
    border-radius: 4px;
    font-size: 0.9rem;
  }
</style>