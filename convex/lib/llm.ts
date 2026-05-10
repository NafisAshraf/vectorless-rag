import OpenAI from "openai";

const MODEL = "google/gemini-3-flash-preview";

function getClient(): OpenAI {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) throw new Error("OPENROUTER_API_KEY not set");
  return new OpenAI({
    apiKey,
    baseURL: "https://openrouter.ai/api/v1",
  });
}

/**
 * Single LLM completion call with retries. temperature=0.
 */
export async function llmCompletion(
  prompt: string,
  model = MODEL,
  maxRetries = 5,
): Promise<string> {
  const client = getClient();
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await client.chat.completions.create({
        model,
        messages: [{ role: "user", content: prompt }],
        temperature: 0,
      });
      return response.choices[0]?.message?.content ?? "";
    } catch (e) {
      if (attempt === maxRetries - 1) throw e;
      await new Promise((r) => setTimeout(r, 1000 * (attempt + 1)));
    }
  }
  return "";
}

/**
 * Run multiple prompts in parallel.
 */
export async function llmCompletionBatch(
  prompts: string[],
  model = MODEL,
): Promise<string[]> {
  return Promise.all(prompts.map((p) => llmCompletion(p, model)));
}
