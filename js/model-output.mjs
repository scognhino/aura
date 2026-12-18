// Gemma 4 emits a native thought-channel delimiter, not Qwen's think tag.
// Do not display or speak intermediate material before its boundary is known.
export function finalGemma(raw) {
  let text = String(raw ?? "").trim();
  const close = "<channel|>";
  const boundary = text.lastIndexOf(close);
  if (boundary >= 0) text = text.slice(boundary + close.length).trim();
  // Some runtimes prepend an empty generic thinking block.
  text = text.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  if (/<\|channel>|<channel\|>|<think>|<\/think>|<\|think\|>/i.test(text)) {
    throw Error("Gemma non ha completato una risposta utilizzabile.");
  }
  // With no native closing delimiter, reject recognizable leaked planning text.
  if (boundary < 0 && /(?:\bdevo (?:rispondere|spiegare|fornire)\b|\brisposta mirata\s*:|\b(?:identificazione|obiettivo della risposta)\s*:\s*|\bI (?:need|should|must) (?:answer|respond)\b)/i.test(text)) {
    throw Error("Gemma ha prodotto testo preparatorio senza una risposta finale.");
  }
  if (!text) throw Error("Gemma non ha prodotto una risposta finale.");
  return text;
}
