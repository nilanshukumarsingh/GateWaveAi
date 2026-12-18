import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { env } from "../config/env.js";

let genAiClient: GoogleGenAI | null = null;

export function isGeminiConfigured(): boolean {
  return Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length > 0);
}

export function getGeminiModelName(): string {
  return env.GEMINI_MODEL || "gemini-2.5-flash";
}

function getClient(): GoogleGenAI | null {
  if (!isGeminiConfigured()) return null;
  if (!genAiClient) {
    genAiClient = new GoogleGenAI({ apiKey: env.GEMINI_API_KEY });
  }
  return genAiClient;
}

export async function generateStructuredWithGemini<T>(params: {
  systemInstruction: string;
  userPrompt: string;
  schema: z.ZodType<T, z.ZodTypeDef, unknown>;
}): Promise<T | null> {
  const client = getClient();
  if (!client) return null;

  const model = getGeminiModelName();
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await client.models.generateContent({
        model,
        contents: params.userPrompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) continue;

      const rawParsed = JSON.parse(rawText);
      const candidate = Array.isArray(rawParsed) ? rawParsed[0] : rawParsed;
      if (candidate && typeof candidate === "object" && !Array.isArray(candidate)) {
        if (!("source" in candidate)) (candidate as Record<string, unknown>).source = "GEMINI";
        if (!("model" in candidate)) (candidate as Record<string, unknown>).model = model;
      }
      return params.schema.parse(candidate);
    } catch (error) {
      if (attempt === 2) {
        const errMsg = error instanceof Error ? error.message : "Unknown Gemini error";
        console.warn("Gemini structured generation failed, falling back to deterministic demo:", errMsg);
        return null;
      }
      await new Promise((r) => setTimeout(r, 300 * attempt));
    }
  }
  return null;
}
