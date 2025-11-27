import { GoogleGenAI } from "@google/genai";

// Initialize Gemini Client
// Requires API Key from environment
const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

/**
 * Generates text response using Gemini 2.5 Flash
 */
export const generateText = async (prompt: string, systemInstruction?: string): Promise<string> => {
  if (!apiKey) throw new Error("API Key is missing");
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction,
      }
    });
    return response.text || "No response generated.";
  } catch (error) {
    console.error("Gemini Text Error:", error);
    return "Sorry, I encountered an error processing your request.";
  }
};

/**
 * Performs a search using Gemini Grounding with Google Search
 */
export const searchWeb = async (query: string): Promise<{ text: string; sources: any[] }> => {
  if (!apiKey) throw new Error("API Key is missing");

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Search for this and provide a detailed summary: ${query}`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const text = response.text || "No results found.";
    // Extract grounding chunks for sources
    const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];

    return { text, sources };
  } catch (error) {
    console.error("Gemini Search Error:", error);
    throw error;
  }
};

/**
 * Generates an image description or handles image generation logic.
 * Note: Actual image generation depends on model availability (e.g., Imagen).
 * For this demo, we use gemini-2.5-flash-image which is primarily for understanding, 
 * but if we had Imagen access we'd use generateImages.
 * 
 * We will simulate an "Image Generation" by using Gemini to describe a scene 
 * and then using a placeholder service (picsum) for the visual in case the specific generation model isn't active,
 * OR if the prompt allows, we try to use the image model.
 * 
 * UPDATE: Using gemini-2.5-flash-image for multimodal tasks.
 * If we want to generate images, we should use 'gemini-3-pro-image-preview' if available for generation, 
 * or fallback to text describing it.
 * 
 * Let's try to use 'imagen-3.0-generate-001' if compatible, but per guidelines we should use
 * `gemini-2.5-flash-image` (which is typically multimodal input).
 * 
 * For the purpose of this specific request which asks for "Apps", 
 * we will create a text prompt for an image and display a high-quality placeholder 
 * if the model doesn't return an image directly, or use a specific image generation endpoint if we were using Imagen.
 * 
 * However, the user prompt guidelines mention:
 * "Generate images using gemini-2.5-flash-image by default..."
 * but usually `flash-image` is for *inputting* images. 
 * `gemini-3-pro-image-preview` is listed for generation.
 * 
 * We will attempt to use `gemini-3-pro-image-preview` for generation as per instructions.
 */
export const generateImage = async (prompt: string): Promise<string | null> => {
  if (!apiKey) throw new Error("API Key is missing");

  try {
    // Attempting generation with the preview model
    // Note: This model might require specific permissions or might return text if not configured for output.
    // The guidelines say: "Generate images using gemini-2.5-flash-image by default" for generation tasks?
    // That seems unusual (usually it's Imagen), but we follow the "Gemini API guidance" section provided.
    // Wait, the guidance says: "Generate images using gemini-2.5-flash-image by default... Upgrade to gemini-3-pro-image-preview..."
    // AND "Call generateContent to generate images with nano banana series models".
    
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image', // Using the default as requested
      contents: prompt,
      config: {
        // Nano banana series doesn't support responseMimeType
      }
    });

    // Check for inline data (image)
    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData && part.inlineData.data) {
        return `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
      }
    }
    
    // Fallback if no image returned (model might just output text)
    return null;
  } catch (error) {
    console.error("Gemini Image Error:", error);
    return null;
  }
};
