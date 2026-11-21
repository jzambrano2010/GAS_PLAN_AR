import { GoogleGenAI, Type } from '@google/genai';
import { NextRequest, NextResponse } from 'next/server';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: NextRequest) {
  try {
    const { appliances } = await req.json();

    if (!appliances || !Array.isArray(appliances)) {
      return NextResponse.json({ error: 'Falta la lista de artefactos' }, { status: 400 });
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: `Artefactos ingresados para auditar: ${JSON.stringify(appliances, null, 2)}`,
      config: {
        systemInstruction: `Eres un Auditor de instalaciones de gas natural en Argentina bajo normativa ENARGAS (NAG-200, NAG-312, NAG-313, NAG-314).
Analiza el listado de artefactos de gas declarados en el proyecto.

REGLAS CRÍTICAS E INVIOLABLES:
1. MANTÉN EL MISMO "id" EXACTO QUE RECIBES PARA CADA ARTEFACTO en el array de respuesta. No alteres ni inventes IDs nuevos.
2. SI EL ARTEFACTO YA POSEE UNA MARCA ESPECÍFICA (ej. "Vantec", "Longvie", "Orbis", "Rheem"), CONSERVA ESA MARCA. No la sobrescribas con otra marca a menos que esté vacía o diga "Estándar".
3. SI UN ARTEFACTO NO POSEE MARCA O DICE "Estándar", ASIGNA MARCAS DIVERSAS Y REALISTAS EN ARGENTINA según la categoría (ej: Cocinas/Hornos -> Longvie, Patrick, Volcan, Florencia; Calefones/Termotanques -> Orbis, Rheem, Señorial, Saiar; Calefactores -> Eskabe, Coppens, Emege; Calderas -> Peisa, Baxi; Anafes -> Domec, TST). NUNCA ASIGNES LA MISMA MARCA A TODOS LOS ARTEFACTOS.
4. Para cada artefacto, busca e introduce la MATRÍCULA DE HOMOLOGACIÓN ENARGAS / IGA / Bureau Veritas oficial correspondiente (ej. "BV-01-0012", "BV-02-0045", "IGA-01-0089", "BV-03-0102", "M-01-0043-001").`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  id: { type: Type.STRING },
                  type: { type: Type.STRING },
                  brand: { type: Type.STRING },
                  model: { type: Type.STRING },
                  approvalCode: { type: Type.STRING },
                  notes: { type: Type.STRING },
                },
                required: ['id', 'brand', 'model', 'approvalCode'],
              },
            },
          },
          required: ['items'],
        },
      },
    });

    const jsonText = response.text || '{}';
    const resultData = JSON.parse(jsonText);

    return NextResponse.json(resultData);
  } catch (err: any) {
    console.error('Error in verify-appliance-matriculas route:', err);
    return NextResponse.json(
      { error: err.message || 'Error al analizar y verificar matrículas con IA' },
      { status: 500 }
    );
  }
}
