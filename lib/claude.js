// Optional: ask Claude to split a task into tiny steps. Needs ANTHROPIC_API_KEY.
export async function tinySteps(task, category, cfg, fetchFn = fetch) {
  const res = await fetchFn(`${cfg.apiBase}/v1/messages`, {
    method: 'POST',
    headers: { 'x-api-key': cfg.apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: cfg.model,
      max_tokens: 400,
      messages: [{
        role: 'user',
        content:
          `Break this task into 3 to 6 tiny, concrete steps for someone with low energy. ` +
          `The first step must take under 2 minutes. Each step is under 12 words, starts with a verb. ` +
          `Reply with only a JSON array of strings.\n\nTask: ${String(task).slice(0, 300)}\nCategory: ${category || 'general'}`,
      }],
    }),
  });
  if (!res.ok) throw new Error(`Claude API returned ${res.status}`);
  const j = await res.json();
  const text = (j.content || []).map((c) => c.text || '').join('');
  const m = /\[[\s\S]*\]/.exec(text);
  const arr = m ? JSON.parse(m[0]) : [];
  const steps = arr.filter((s) => typeof s === 'string' && s.trim()).slice(0, 6).map((t) => ({ t: t.trim(), d: false }));
  if (!steps.length) throw new Error('No steps returned');
  return steps;
}
