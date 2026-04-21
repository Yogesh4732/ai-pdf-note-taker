const {
  GoogleGenerativeAI,
  HarmCategory,
  HarmBlockThreshold,
} = require("@google/generative-ai");

const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(apiKey);

const MODEL_FALLBACKS = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"];

const createChatSession = (modelName) => {
  const model = genAI.getGenerativeModel({
    model: modelName,
  });

  return model.startChat({
    generationConfig,
    history: [],
  });
};

const generationConfig = {
  temperature: 1,
  topP: 0.95,
  topK: 40,
  maxOutputTokens: 8192,
  responseMimeType: "text/plain",
};

const isRetryableGeminiError = (error) => {
  const message = String(error?.message || "").toLowerCase();
  const status = error?.status || error?.response?.status;

  return (
    status === 503 ||
    status === 429 ||
    message.includes("high demand") ||
    message.includes("temporarily unavailable") ||
    message.includes("overloaded")
  );
};

export const sendMessageWithFallback = async (prompt) => {
  let lastError;

  for (const modelName of MODEL_FALLBACKS) {
    try {
      const chatSession = createChatSession(modelName);
      const result = await chatSession.sendMessage(prompt);
      const text = result?.response?.text?.();

      if (!text) {
        throw new Error(`Gemini returned an empty response from ${modelName}.`);
      }

      return { text, modelName };
    } catch (error) {
      lastError = error;

      if (!isRetryableGeminiError(error) || modelName === MODEL_FALLBACKS.at(-1)) {
        throw error;
      }
    }
  }

  throw lastError;
};

export const chatSession = createChatSession(MODEL_FALLBACKS[0]);

// const result = await chatSession.sendMessage("INSERT_INPUT_HERE");
// console.log(result.response.text());
