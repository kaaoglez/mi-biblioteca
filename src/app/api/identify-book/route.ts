import { NextRequest, NextResponse } from 'next/server';

export async function POST(request: NextRequest) {
  try {
    const { imageData } = await request.json();

    if (!imageData) {
      return NextResponse.json({ error: 'Imagen no proporcionada' }, { status: 400 });
    }

    // Use the SDK to identify the book (vision API)
    const ZAIDefault = (await import('z-ai-web-dev-sdk')).default;
    const client = await ZAIDefault.create();

    const result = await client.chat.completions.createVision({
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image_url',
              image_url: {
                url: imageData.startsWith('data:')
                  ? imageData
                  : `data:image/jpeg;base64,${imageData}`,
              },
            },
            {
              type: 'text',
              text: `Analiza esta imagen de la portada de un libro y proporciona la siguiente información en formato JSON. Si no puedes identificar el libro con certeza, intenta obtener la mayor información posible de lo que ves:

{
  "title": "título del libro",
  "author": "nombre del autor",
  "description": "breve descripción del libro (1-2 oraciones)",
  "publisher": "editorial si es visible",
  "yearPublished": "año de publicación si es visible (como número entero)",
  "isbn": "ISBN si es visible",
  "language": "idioma del libro",
  "category": "género/categoría del libro",
  "confidence": "nivel de confianza de 1 a 10"
}

Responde SOLO con el JSON, sin texto adicional.`,
            },
          ],
        },
      ],
    });

    const content = result.choices?.[0]?.message?.content || '';

    // Try to extract JSON from the response
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const bookInfo = JSON.parse(jsonMatch[0]);
      return NextResponse.json(bookInfo);
    }

    return NextResponse.json({ error: 'Could not extract book information' }, { status: 400 });
  } catch (error) {
    console.error('Error identifying book:', error);
    return NextResponse.json({ error: 'Error identifying book' }, { status: 500 });
  }
}
