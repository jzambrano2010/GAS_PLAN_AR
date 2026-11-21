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
            'Requisito de Clave Personal: Debés ingresar tu propia clave API Key personal de Google Gemini en la Pestaña 6 (Licencias y Configuración) para buscar precios web.',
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

    const promptText = `Buscá estimaciones de precios de mercado actuales en Argentina (Mercado Libre Argentina / Saladillo Sigas Thermofusión / Sanitaria Córdoba / Distribuidores de Gas) expresados en pesos argentinos ($ ARS) para los siguientes materiales de gas natural:
- Tira de 4m Caño Sigas Termofusión 20mm (1/2")
- Tira de 4m Caño Sigas Termofusión 25mm (3/4")
- Tira de 4m Caño Sigas Termofusión 32mm (1")
- Codo 90° Sigas Termofusión 20mm
- Codo 90° Sigas Termofusión 25mm
- Te Sigas Termofusión 25mm
- Llave de Paso Gas con Fusión 20mm (1/2")
- Llave de Paso Gas con Fusión 25mm (3/4")
- Nicho Regulador Completo con Regulador 6m³/h
- Rejilla de Ventilación Homologada 15x15 (100 cm2)
- Rejilla de Ventilación Homologada 20x20 (200 cm2)

Devolvé únicamente un objeto JSON con el valor numérico exacto aproximado para cada ítem en Pesos Argentinos ($ ARS).`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: promptText,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            pipe20mm: { type: Type.INTEGER },
            pipe25mm: { type: Type.INTEGER },
            pipe32mm: { type: Type.INTEGER },
            elbow20mm: { type: Type.INTEGER },
            elbow25mm: { type: Type.INTEGER },
            tee25mm: { type: Type.INTEGER },
            valve20mm: { type: Type.INTEGER },
            valve25mm: { type: Type.INTEGER },
            regulatorKit: { type: Type.INTEGER },
            grid100cm2: { type: Type.INTEGER },
            grid200cm2: { type: Type.INTEGER },
          },
        },
      },
    });

    const jsonStr = (response.text || '{}').trim();
    const data = JSON.parse(jsonStr);

    return NextResponse.json(data);
  } catch (err: any) {
    console.error('Error in search-prices API:', err);
    return NextResponse.json(
      { error: err.message || 'Error buscando precios web' },
      { status: 500 }
    );
  }
}
