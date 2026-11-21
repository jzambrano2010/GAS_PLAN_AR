import { GoogleGenAI, Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const customApiKey = req.headers.get('x-gemini-api-key');
    const body = await req.json().catch(() => ({}));
    const keyToUse = customApiKey || body.apiKey || process.env.GEMINI_API_KEY;

    if (!keyToUse) {
      return NextResponse.json(
        { error: 'Se requiere una clave API Key de Gemini para la verificación de materiales ENARGAS.' },
        { status: 400 }
      );
    }

    const materials = body.materials || [];

    const ai = new GoogleGenAI({
      apiKey: keyToUse,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: `Materiales presentados: ${JSON.stringify(materials, null, 2)}`,
      config: {
        systemInstruction: `Eres un auditor técnico senior especializado en homologación de materiales de Gas Natural para ENARGAS (Ente Nacional Regulador del Gas en Argentina), IGA (Instituto del Gas Argentino) y Bureau Veritas.

Analiza los materiales y sus códigos de matrícula de homologación presentados para un expediente técnico Formulario 3.4A.

Para cada material, verifica:
1. Si cumple con la norma técnica declarada (NAG-E 210 Sigas Thermofusión, NAG-250 Acero Epoxi, NAG-212 Válvulas, NAG-235 Reguladores, NAG-200 Cap. 5 & 6 Ventilaciones).
2. Asigna el estado "VERIFICADO" si el código/marca es normativamente válido o congruente en Argentina.
3. Escribe un dictamen de aprobación normativo ("OK VERIFICADO ENARGAS").`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            overallStatus: { type: Type.STRING, description: 'Estado general de homologación' },
            verifiedMaterials: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  materialName: { type: Type.STRING },
                  approvalCode: { type: Type.STRING },
                  brand: { type: Type.STRING },
                  norm: { type: Type.STRING },
                  status: { type: Type.STRING, description: 'VERIFICADO o OBSERVED' },
                  verificationNotes: { type: Type.STRING, description: 'Dictamen de cumplimiento normativo' },
                },
                required: ['materialName', 'approvalCode', 'brand', 'norm', 'status', 'verificationNotes'],
              },
            },
          },
          required: ['overallStatus', 'verifiedMaterials'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}');
    return NextResponse.json(parsed);
  } catch (err: any) {
    console.error('Error verifying gas materials:', err);
    return NextResponse.json(
      { error: err.message || 'Error durante la verificación con IA de materiales ENARGAS.' },
      { status: 500 }
    );
  }
}
