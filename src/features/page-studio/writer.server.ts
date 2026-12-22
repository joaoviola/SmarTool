/**
 * The `complete(prompt) => text` the page core asks for when it writes the words of a recreated
 * page. The core owns the prompt and checks what comes back; this only carries it to Claude.
 *
 * The key stays here, on the server, in ANTHROPIC_API_KEY. When there is no key, or the call
 * fails, no writer is supplied and the page still opens with [guidance] in brackets to fill in —
 * which is what the skill asks for.
 */

const MODEL = "claude-opus-5";
const MAX_TOKENS = 4_000;

export function completeWithClaude(): ((prompt: string) => Promise<string>) | null {
  const apiKey = process.env["ANTHROPIC_API_KEY"];
  if (!apiKey) return null;

  return async (prompt: string) => {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    const client = new Anthropic({ apiKey });
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: MAX_TOKENS,
      // Copy for a landing page is not a reasoning task; thinking would only add latency.
      thinking: { type: "disabled" },
      output_config: { effort: "medium" },
      messages: [{ role: "user", content: prompt }],
    });
    return response.content
      .filter((block) => block.type === "text")
      .map((block) => block.text)
      .join("");
  };
}
