import { GoogleGenAI, Modality } from "@google/genai";
import { SummaryLength } from "../types";
import { SUMMARY_LENGTH_PROMPT } from "../constants";

export const summarizeText = async (
  text: string,
  length: SummaryLength,
  language: string,
  apiKey: string,
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey });
  const summaryLengthDescription = SUMMARY_LENGTH_PROMPT[length];
  
  const prompt = `
Bạn là một chuyên gia tóm tắt văn bản. Nhiệm vụ của bạn là cung cấp một bản tóm tắt rõ ràng, ngắn gọn và dễ hiểu cho văn bản sau.

Vui lòng tuân thủ các hướng dẫn sau:
1.  **Độ dài tóm tắt:** Bản tóm tắt nên là ${summaryLengthDescription}.
2.  **Ngôn ngữ đầu ra:** Bản tóm tắt phải được viết bằng tiếng ${language}.
3.  **Nội dung:** Nắm bắt các ý chính, điểm chính và kết luận quan trọng của văn bản. Không bao gồm các chi tiết nhỏ.
4.  **Định dạng:** Sử dụng ngôn ngữ rõ ràng và đơn giản. Định dạng đầu ra để dễ đọc.

Đây là văn bản cần tóm tắt:
---
${text}
---
`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });
    
    if (response && response.text) {
      return response.text;
    } else {
      throw new Error("Phản hồi của AI trống hoặc không hợp lệ.");
    }
  } catch (error) {
    console.error("Error calling Gemini API:", error);
    throw new Error("Không thể tóm tắt văn bản. Vui lòng kiểm tra khóa API của bạn và thử lại. Dịch vụ AI có thể tạm thời không khả dụng.");
  }
};

export const generateSpeech = async (text: string, apiKey: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey });
  try {
    // Sanitize the text to remove markdown and other formatting that can interfere with TTS.
    const cleanText = text
      .replace(/(\*\*|__)(.*?)\1/g, '$2') // Bold
      .replace(/(\*|_)(.*?)\1/g, '$2')   // Italic
      .replace(/`{1,3}(.*?)`{1,3}/g, '$1') // Inline code and code blocks
      .replace(/\[(.*?)\]\(.*?\)/g, '$1') // Links
      .replace(/^(#+\s*)/gm, '')         // Headers
      .replace(/^>\s*/gm, '')             // Blockquotes
      .replace(/^(\s*(\*|-|\+)\s*)/gm, '') // List bullets
      .replace(/^-{3,}\s*$/gm, '')       // Horizontal rules
      .replace(/<\/?[^>]+(>|$)/g, '')   // HTML tags
      .replace(/(\r\n|\n|\r)/gm, ' ')      // Newlines to spaces
      .replace(/\s+/g, ' ')              // Collapse whitespace
      .trim();

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: cleanText }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      return base64Audio;
    } else {
      throw new Error("Phản hồi âm thanh của AI trống hoặc không hợp lệ.");
    }

  } catch (error) {
    console.error("Error calling Gemini TTS API:", error);
    throw new Error("Không thể tạo âm thanh. Vui lòng kiểm tra khóa API của bạn. Dịch vụ AI có thể tạm thời không khả dụng.");
  }
}