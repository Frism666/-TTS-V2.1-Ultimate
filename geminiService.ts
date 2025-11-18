import { GoogleGenAI, Modality } from "@google/genai";

const getAiClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key is missing");
  }
  return new GoogleGenAI({ apiKey });
};

// Helper to write strings into DataView for WAV header
const writeString = (view: DataView, offset: number, string: string) => {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
};

// Convert base64 raw PCM to WAV Blob with correct headers
export const base64ToWav = (base64: string): Blob => {
  const binaryString = atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  // WAV Header parameters for Gemini TTS (24kHz, 16-bit, Mono)
  const numChannels = 1;
  const sampleRate = 24000;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = bytes.length;
  const headerSize = 44;
  
  const buffer = new ArrayBuffer(headerSize + dataSize);
  const view = new DataView(buffer);

  // RIFF chunk descriptor
  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeString(view, 8, 'WAVE');

  // fmt sub-chunk
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true); // Subchunk1Size (16 for PCM)
  view.setUint16(20, 1, true); // AudioFormat (1 for PCM)
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);

  // data sub-chunk
  writeString(view, 36, 'data');
  view.setUint32(40, dataSize, true);

  // Write PCM data
  const pcmData = new Uint8Array(buffer, headerSize);
  pcmData.set(bytes);

  return new Blob([buffer], { type: 'audio/wav' });
};

export const formatTextForTTS = async (inputText: string, languageName: string): Promise<string> => {
  const ai = getAiClient();

  // Dynamic Prompt based on Language Name
  const prompt = `
You are a TTS Text Formatter.

Your task:
Rewrite the user's raw text into a script optimized for Text-to-Speech (TTS) engines.

Based on the following text:
${inputText}

Create a narrative version that:
- Flows naturally like human speech
- Uses short, punchy sentences
- Is concise and to the point
- Removes numbering (remove "1. Hook", "2. Body", etc)
- Removes list formatting
- Avoids repetitive words
- Is suitable for AI voice reading
- IMPORTANT: TRANSLATE OR KEEP IN ${languageName.toUpperCase()} LANGUAGE.

Add subtle rhythm using "..." or commas if necessary for pacing.

Output format MUST be exactly:

[VOICE TEXT]
(the final clean narrative text in ${languageName} ready for TTS)
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        temperature: 0.7,
      }
    });

    return response.text || "";
  } catch (error) {
    console.error("Gemini Text API Error:", error);
    throw new Error("Failed to format text.");
  }
};

export const generateSpeech = async (text: string, voiceName: string = 'Fenrir', speed: number = 1.0, pitch: number = 0.0): Promise<string> => {
  const ai = getAiClient();

  // Strip the tag if present
  const cleanText = text.replace('[VOICE TEXT]', '').trim();

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: cleanText }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { 
                voiceName: voiceName 
              },
            },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error("No audio data returned");
    }
    return base64Audio;
  } catch (error) {
    console.error("Gemini TTS API Error:", error);
    throw new Error("Failed to generate speech.");
  }
};