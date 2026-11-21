import { GoogleGenAI, Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const customApiKey = req.headers.get('x-gemini-api-key');
    const apiKeyToUse = customApiKey || process.env.GEMINI_API_KEY;

    if (!apiKeyToUse) {
      return NextResponse.json(
        {
          error:
            'Requisito de Clave Personal: Debés ingresar tu propia clave API Key de Google Gemini en la Pestaña 6 (Licencias y Configuración) para analizar el plano de gas con IA.',
        },
        { status: 400 }
      );
    }

    const ai = new GoogleGenAI({
      apiKey: apiKeyToUse,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const { images, hint, pixelsPerMeter } = await req.json();

    if (!images || !Array.isArray(images) || images.length === 0) {
      return NextResponse.json({ error: 'No se enviaron imágenes del plano' }, { status: 400 });
    }

    // Limit to max 4 images
    const selectedImages = images.slice(0, 4);

    const imageParts = selectedImages.map((b64: string) => ({
      inlineData: {
        mimeType: 'image/jpeg',
        data: b64,
      },
    }));

    const promptText = `Sos un Ingeniero Matriculado de Gas Natural especializado en las normas ENARGAS NAG-200 (2025), NAG-E 210 (Sistemas de Cañerías de Polietileno con Alma de Acero por Termofusión - Sigas / TuboSan), NAG-250 (Acero Epoxi) y reglamentos de distribuidoras (Ecogas, Metrogas, Naturgy, Camuzzi).

Analizá minuciosamente la(s) imagen(es) provista(s) del plano de la instalación domiciliaria de gas natural y sus tablas de cálculo asociadas.

Información adicional de escala:
${pixelsPerMeter ? `Escala calibrada en el visor: ${pixelsPerMeter.toFixed(2)} píxeles por metro.` : 'Escala no calibrada manualmente, estimar dimensiones en base a cotas del plano.'}
Indicaciones adicionales del usuario: ${hint || 'Ninguna'}.

REGLAS CRÍTICAS DE EXTRACCIÓN:
1. **RESPETA Y EXTRAE LA NOMENCLATURA EXACTA DE NODOS DEL PLANO**: Si las tablas o la planta usan letras/números específicos para los nodos (ejemplo: A, B, C, D, E, F para bocas y 1, 2, 3, 4, 5, M para medidor/derivadores en tramos como A-1, B-2, C-2, 2-1, 1-3, D-3, 3-4, E-5, F-5, 5-4, 4-M), MANTÉN ESAS MISMAS LETRAS Y NÚMEROS EN LOS CAMPOS \`fromNode\` Y \`toNode\`.
2. **ARTEFACTOS FUTUROS (Fut. / Ampliación Futura)**: Si en la planta o planilla un artefacto o boca está indicado como "Fut.", "Futura", "Taponado" o "Reserva", incorpóralo al listado de artefactos marcando la propiedad \`isFuture: true\`.
3. **Artefactos de gas presentes**: Cocina, Calefón, Termotanque, Calefactores (TB, TBU, TN), Horno, Anafe, Caldera.
4. **Tramos y Cañerías de Gas**: Extrae longitudes reales (m), diámetros (mm / pulgadas) y caudales Q (m³/h) indicados en las tablas del plano.

Devolver la respuesta estrictamente en el formato JSON definido en el esquema.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: [
        {
          parts: [{ text: promptText }, ...imageParts],
        },
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            appliances: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING, description: 'Ej: Cocina, Calefón, Termotanque, Calefactor TB, Calefactor TN, Caldera' },
                  brand: { type: Type.STRING },
                  room: { type: Type.STRING },
                  consumptionKcal: { type: Type.NUMBER, description: 'Consumo térmico en kcal/h' },
                  consumptionM3h: { type: Type.NUMBER, description: 'Consumo en m³/h de gas natural (kcal / 9300)' },
                  chamberType: { type: Type.STRING, description: 'Estanca (Tipo C), Tiro Natural (Tipo B), O bien Sin Salida (Tipo A)' },
                  ventDiameterMm: { type: Type.NUMBER },
                  isFuture: { type: Type.BOOLEAN, description: 'Verdadero si está indicado como Fut. / Futura Instalación / Taponado' },
                },
                required: ['type', 'room', 'consumptionKcal', 'consumptionM3h', 'chamberType'],
              },
            },
            rooms: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  areaM2: { type: Type.NUMBER },
                  volumeM3: { type: Type.NUMBER },
                  installedKcal: { type: Type.NUMBER },
                  upperVentCm2: { type: Type.NUMBER },
                  lowerVentCm2: { type: Type.NUMBER },
                  isAllowed: { type: Type.BOOLEAN },
                  notes: { type: Type.STRING },
                },
                required: ['name', 'areaM2', 'volumeM3', 'installedKcal', 'isAllowed'],
              },
            },
            pipeSections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  fromNode: { type: Type.STRING },
                  toNode: { type: Type.STRING },
                  realLength: { type: Type.NUMBER, description: 'Longitud en metros' },
                  nominalDiameter: { type: Type.STRING, description: 'Ej: 20mm (1/2"), 25mm (3/4"), 32mm (1")' },
                  flowRateM3h: { type: Type.NUMBER, description: 'Caudal en m³/h' },
                  material: { type: Type.STRING, description: 'Sigas Thermofusion o Acero Epoxi' },
                },
                required: ['fromNode', 'toNode', 'realLength', 'nominalDiameter', 'flowRateM3h'],
              },
            },
            fittings: {
              type: Type.OBJECT,
              properties: {
                elbows90: { type: Type.INTEGER },
                elbows45: { type: Type.INTEGER },
                teesSide: { type: Type.INTEGER },
                teesFront: { type: Type.INTEGER },
                valves: { type: Type.INTEGER },
                reductions: { type: Type.INTEGER },
                transitions: { type: Type.INTEGER },
                regulatorNiche: { type: Type.INTEGER },
              },
            },
            summary: {
              type: Type.STRING,
              description: 'Resumen ejecutivo de la instalación de gas analizada',
            },
            nag200ComplianceNotice: {
              type: Type.STRING,
              description: 'Dictamen de cumplimiento normativo NAG-200 / NAG-E 210',
            },
          },
          required: ['appliances', 'rooms', 'pipeSections', 'fittings', 'summary', 'nag200ComplianceNotice'],
        },
      },
    });

    const jsonStr = (response.text || '{}').trim();
    const data = JSON.parse(jsonStr);

    return NextResponse.json(data);
  } catch (err: any) {
    console.error('Error in analyze-blueprint API:', err);
    return NextResponse.json(
      { error: err.message || 'Error analizando plano de gas con IA' },
      { status: 500 }
    );
  }
}
