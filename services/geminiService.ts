
import { GoogleGenAI, Type } from "@google/genai";
import { ISettings } from "../types";

// Helper to get client with dynamic key and endpoint
const getClient = (settings?: ISettings) => {
  const apiKey = settings?.apiKey || process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing. Please set it in Settings.");
  }
  
  // Pass custom baseUrl if provided
  return new GoogleGenAI({ 
    apiKey, 
    baseUrl: settings?.apiEndpoint || undefined
  });
};

const shapeSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING, description: "A short name for the element" },
    d: { type: Type.STRING, description: "The SVG path data (d attribute)" },
    explanation: { type: Type.STRING, description: "Brief explanation of the shape" }
  },
  required: ["d", "name"]
};

/**
 * Generates an SVG path for a specific scientific query.
 */
export const generateScientificShape = async (prompt: string, settings?: ISettings): Promise<{ name: string; d: string; explanation?: string }> => {
  try {
    const ai = getClient(settings);
    const modelName = settings?.modelName || "gemini-2.5-flash";

    const response = await ai.models.generateContent({
      model: modelName,
      contents: `Create a valid SVG path ('d' attribute only) for a scientific diagram element representing: "${prompt}". 
      Ensure the path is normalized to fit within a 100x100 viewbox if possible, or keep it relative. 
      Do not include the <svg> tag, just the path data string.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: shapeSchema,
        systemInstruction: "You are an expert scientific illustrator. You generate precise SVG paths for chemistry, biology, and physics diagrams."
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    
    return JSON.parse(text);
  } catch (error) {
    console.error("Gemini Shape Generation Error:", error);
    throw error;
  }
};

/**
 * Performs a boolean operation or complex transformation using AI understanding of the paths.
 */
export const performSmartOperation = async (operation: string, shapesData: string[], settings?: ISettings): Promise<string> => {
  try {
    const ai = getClient(settings);
    const modelName = settings?.modelName || "gemini-2.5-flash";

    const response = await ai.models.generateContent({
      model: modelName,
      contents: `Perform a "${operation}" operation on the following SVG path data strings. 
      Return a single merged/modified SVG path string ('d' attribute).
      
      Paths:
      ${JSON.stringify(shapesData)}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
            type: Type.OBJECT,
            properties: {
                d: { type: Type.STRING }
            }
        }
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    const result = JSON.parse(text);
    return result.d;
  } catch (error) {
    console.error("Gemini Operation Error:", error);
    throw error;
  }
};