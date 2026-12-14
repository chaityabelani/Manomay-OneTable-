import { z } from "zod";

export const ScannedDishSchema = z.object({
  name: z.string().min(1),
  description: z.string().default(""),
  category: z.string().default("Specials"),
  price: z.number().nonnegative(),
  isVeg: z.boolean(),
  estimatedPrepMinutes: z.number().int().min(2).max(45).default(10),
  spiceLevel: z.enum(["mild", "medium", "spicy"]).default("medium"),
  isJainAvailable: z.boolean().default(false),
  modifiers: z
    .array(
      z.object({
        name: z.string(),
        options: z.array(z.string()),
      })
    )
    .default([]),
});

export type ScannedDish = z.infer<typeof ScannedDishSchema>;

export interface ScanMenuResult {
  source: "gemini-2.5-flash";
  dishes: ScannedDish[];
  error?: string;
}

/**
 * Calls Gemini 2.5 Flash to extract structured Indian food-court menu items
 * with FSSAI veg/non-veg classification, prep times, and modifiers.
 */
export async function scanMenuImage(params: {
  imageBase64?: string;
  mimeType?: string;
  rawMenuText?: string;
}): Promise<ScanMenuResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      source: "gemini-2.5-flash",
      dishes: [],
      error: "GEMINI_API_KEY is not configured.",
    };
  }
  if (!params.imageBase64 && !params.rawMenuText) {
    return {
      source: "gemini-2.5-flash",
      dishes: [],
      error: "Upload a menu board photo or paste menu text first.",
    };
  }

  const prompt = `You are an Indian food-court menu digitizer for Manomay.
Extract every dish from this menu board image or text into strict JSON:
{
  "dishes": [
    {
      "name": "string",
      "description": "short appetizing description under 120 chars",
      "category": "string (e.g. Chaat, Tawa Mains, Rolls, Beverages)",
      "price": number (in INR, integer),
      "isVeg": boolean (strict FSSAI classification: false for chicken, mutton, fish, egg, prawn),
      "estimatedPrepMinutes": number (2 to 30),
      "spiceLevel": "mild" | "medium" | "spicy",
      "isJainAvailable": boolean,
      "modifiers": [{"name": "Portion" | "Spice" | "Dietary", "options": ["Half", "Full"]}]
    }
  ]
}
Return ONLY valid JSON.`;

  const parts: Array<Record<string, unknown>> = [{ text: prompt }];
  if (params.rawMenuText) {
    parts.push({ text: `Menu text:\n${params.rawMenuText}` });
  }
  if (params.imageBase64) {
    const cleanBase64 = params.imageBase64.replace(/^data:[^;]+;base64,/, "");
    parts.push({
      inlineData: {
        mimeType: params.mimeType || "image/jpeg",
        data: cleanBase64,
      },
    });
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini HTTP ${response.status}`);
    }

    const data = await response.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Empty Gemini response");

    const parsedJson = JSON.parse(text);
    const validated = z.object({ dishes: z.array(ScannedDishSchema) }).parse(parsedJson);
    return {
      source: "gemini-2.5-flash",
      dishes: validated.dishes,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gemini scan failed";
    console.error("[scanMenuImage] Error:", msg);
    return {
      source: "gemini-2.5-flash",
      dishes: [],
      error: msg,
    };
  }
}
