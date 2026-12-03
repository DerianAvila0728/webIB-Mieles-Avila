// @ts-nocheck
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function responder(cuerpo: unknown, status = 200) {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

const INSTRUCCION = `Eres un asistente de recepción de un gimnasio llamado GYM & WELLNESS PRO.
Analiza el texto, imagen o audio enviado por el usuario y extrae los datos para registrar una suscripción o rutina.
Responde ÚNICAMENTE con un objeto JSON válido con exactamente estas tres claves:
- "rutina": texto breve con el objetivo o rutina del socio (ej. "Rutina de fuerza e hipertrofia").
- "plan_id": número entero del plan sugerido (1 = Básico Mensual, 2 = Pro Trimestral, 3 = VIP Anual). Si no se menciona, usa 1.
- "estado": texto que debe ser "Activa" o "Pendiente" (si menciona que ya pagó o quiere iniciar hoy, "Activa"; si solo reserva o cotiza, "Pendiente").
No incluyas markdown ni texto adicional fuera del JSON.`;

Deno.serve(async (peticion) => {
  if (peticion.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (peticion.method !== "POST") {
    return responder({ error: "Método no permitido." }, 405);
  }

  // 1. Verificar sesión válida en Supabase Auth
  const authHeader = peticion.headers.get("Authorization") ?? "";
  const apiKey = peticion.headers.get("apikey") ?? "";

  if (!authHeader.startsWith("Bearer ")) {
    return responder({ error: "Inicie sesión para usar el asistente." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const resUsuario = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: apiKey,
      Authorization: authHeader,
    },
  });

  if (!resUsuario.ok) {
    return responder({ error: "Inicie sesión para usar el asistente." }, 401);
  }

  // 2. Validar entrada (texto, imagen o audio)
  let datos: {
    text?: string;
    imageBase64?: string;
    imageMime?: string;
    audioBase64?: string;
    audioMime?: string;
  };
  try {
    datos = await peticion.json();
  } catch {
    return responder({ error: "Formato de petición inválido." }, 400);
  }

  const texto = (datos.text ?? "").trim();
  const tieneImagen = Boolean(datos.imageBase64);
  const tieneAudio = Boolean(datos.audioBase64);

  if (!texto && !tieneImagen && !tieneAudio) {
    return responder({ error: "Escriba, dicte o adjunte una foto." }, 400);
  }

  if (texto.length > 2000) {
    return responder({ error: "El texto supera el límite de 2000 caracteres." }, 400);
  }

  // 3. Llamar a Google Gemini con la clave secreta
  const geminiKey = (Deno.env.get("GEMINI_API_KEY") ?? "").trim();

  if (!geminiKey) {
    return responder({ error: "Falta configurar GEMINI_API_KEY." }, 503);
  }

  const partes: Array<Record<string, unknown>> = [{ text: INSTRUCCION }];

  if (texto) {
    partes.push({ text: `Solicitud del cliente: ${texto}` });
  }
  if (tieneImagen && datos.imageBase64) {
    partes.push({
      inline_data: {
        mime_type: datos.imageMime || "image/jpeg",
        data: datos.imageBase64,
      },
    });
  }
  if (tieneAudio && datos.audioBase64) {
    partes.push({
      inline_data: {
        mime_type: datos.audioMime || "audio/webm",
        data: datos.audioBase64,
      },
    });
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(() => controlador.abort(), 14000);

  try {
    let textoRespuesta = "";
    let ultimoDetalle = "";

    const modelos = [
      "gemini-3-flash-preview",
      "gemini-2.5-flash",
      "gemini-flash-latest",
      "gemini-2.5-flash-lite",
      "gemini-2.0-flash",
    ];

    for (const modelo of modelos) {
      const respGemini = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controlador.signal,
          body: JSON.stringify({
            contents: [{ parts: partes }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.2,
            },
          }),
        }
      );

      if (respGemini.ok) {
        const jsonGemini = await respGemini.json();
        textoRespuesta = jsonGemini?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        if (textoRespuesta) break;
      } else {
        ultimoDetalle = `(${respGemini.status}) ${await respGemini.text()}`;
        console.error("Error Gemini con", modelo, ultimoDetalle);
      }
    }

    // Respaldo: consultar los modelos activos asociados a la clave
    if (!textoRespuesta) {
      const respLista = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(geminiKey)}`,
        { signal: controlador.signal }
      );
      if (respLista.ok) {
        const listaJson = await respLista.json();
        const modeloActivo = (listaJson?.models ?? []).find(
          (m: { name?: string; supportedGenerationMethods?: string[] }) => {
            const nombre = (m.name ?? "").toLowerCase();
            return (
              m.supportedGenerationMethods?.includes("generateContent") &&
              (nombre.includes("gemini-2.5-flash") ||
                nombre.includes("gemini-3-flash") ||
                nombre.includes("gemini-flash") ||
                nombre.includes("gemini-2.0-flash")) &&
              !nombre.includes("tts") &&
              !nombre.includes("image") &&
              !nombre.includes("audio") &&
              !nombre.includes("live")
            );
          }
        );
        if (modeloActivo?.name) {
          const respFallback = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/${modeloActivo.name}:generateContent?key=${encodeURIComponent(geminiKey)}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              signal: controlador.signal,
              body: JSON.stringify({
                contents: [{ parts: partes }],
                generationConfig: {
                  responseMimeType: "application/json",
                  temperature: 0.2,
                },
              }),
            }
          );
          if (respFallback.ok) {
            const jsonFb = await respFallback.json();
            textoRespuesta = jsonFb?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
          } else {
            ultimoDetalle = `(${respFallback.status}) ${await respFallback.text()}`;
          }
        }
      }
    }

    clearTimeout(temporizador);

    if (!textoRespuesta) {
      return responder({ error: "Error Gemini: " + ultimoDetalle.slice(0, 220) }, 503);
    }

    const limpio = textoRespuesta.replace(/```json|```/g, "").trim();
    const propuesta = JSON.parse(limpio);

    // 4. Validar salida antes de devolverla al navegador
    const rutina = typeof propuesta.rutina === "string" ? propuesta.rutina.trim() : "";
    const planId = Number(propuesta.plan_id);
    const estado =
      propuesta.estado === "Activa" || propuesta.estado === "Pendiente"
        ? propuesta.estado
        : "Pendiente";

    if (!rutina || ![1, 2, 3].includes(planId)) {
      return responder({ error: "La IA no propuso datos que sirvan." }, 502);
    }

    return responder({
      rutina,
      plan_id: planId,
      estado,
    });
  } catch (err) {
    clearTimeout(temporizador);
    if ((err as Error).name === "AbortError") {
      return responder({ error: "La IA no respondió a tiempo." }, 504);
    }
    console.error("Fallo inesperado en asistente:", err);
    return responder({ error: "La IA no propuso datos que sirvan." }, 502);
  }
});