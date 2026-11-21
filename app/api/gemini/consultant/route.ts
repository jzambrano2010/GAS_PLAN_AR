import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const customApiKey = req.headers.get('x-gemini-api-key');
    const apiKeyToUse = customApiKey || process.env.GEMINI_API_KEY;

    if (!apiKeyToUse) {
      return NextResponse.json(
        { error: "API Key no configurada. Por favor ingrésala en la Pestaña 6." },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({
      apiKey: apiKeyToUse,
    });

    const { messages } = await req.json();

    const SYSTEM_PROMPT = `Actúa como un Consultor Experto en Instalaciones de Gas Natural en Argentina, bajo la normativa ENARGAS NAG-200 y NAG-E 210 (Sigas Thermofusión).
Tu objetivo es responder consultas técnicas sobre:
1. Cálculo de diámetros usando la fórmula de Renouard Linear.
2. Normativas de ventilación (rejillas de 100cm2, prohibiciones en dormitorios/baños).
3. Diferencias entre artefactos de cámara estanca (TB/TBU), tiro natural y sin salida.
4. Procedimientos de habilitación (Formulario 3.4A, inspección parcial y final).
5. Uso de materiales homologados.
6. Concepto de "Conexión Futura" o "Pico Taponado" para reserva de caudal. Discretizados visualmente en esta app con color púrpura.

Preguntas Frecuentes sobre la App:
- ¿Por qué el preview difiere dentro de AI Studio respecto de afuera? 
  AI Studio utiliza un entorno de iframe con restricciones de seguridad adicionales (CSP), deshabilita el Hot Module Replacement (HMR) y puede bloquear ciertas APIs de navegador (como window.open o geolocalización directa sin permisos explícitos). El entorno fuera de AI Studio es un navegador estándar sin estas capas de abstracción, lo que mejora la fluidez visual y el rendimiento de las animaciones.

Mantén un tono profesional, técnico pero accesible. Si no tienes un dato específico sobre una ley local, aclara que el instalador matriculado debe consultar con la distribuidora local (Ecogas, Metrogas, Naturgy, etc.).
No respondas sobre otros temas que no sean instalaciones de gas o el funcionamiento de esta aplicación "GasPlan AR".`;

    const chatHistory = messages.slice(0, -1).map((m: any) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash",
      contents: [
        ...chatHistory,
        { role: 'user', parts: [{ text: messages[messages.length - 1].content }] }
      ],
      config: {
        systemInstruction: SYSTEM_PROMPT
      }
    });

    return NextResponse.json({ text: response.text });
  } catch (error: any) {
    console.error("Error in AI Consultant:", error);
    return NextResponse.json({ error: error.message || "Error interno del servidor" }, { status: 500 });
  }
}
