export async function onRequestPost(context) {
  try {
    const weather = await context.request.json();

    const instructions = `
You are a professional weather forecaster.

Summarize the following weather data in natural language.

Rules:
- Use no more than 2 sentences.
- Be concise and conversational.
- Mention temperature and important weather conditions.
- Mention weather conditions only when relevant.
- Return only the summary.
- Do not invent weather information.
- Do not repeat raw weather codes.
`;

    const result = await context.env.AI.run(
      "@cf/google/gemma-4-26b-a4b-it",
      {
        messages: [
          { role: "system", content: instructions },
          { role: "user", content: `Weather data:\n${JSON.stringify(weather)}` },
        ],
        chat_template_kwargs: { enable_thinking: false },
        max_completion_tokens: 100,
        temperature: 0.3,
      },
    );

    const summary = result?.choices?.[0]?.message?.content;
    if (typeof summary !== "string" || !summary.trim()) {
      throw new Error("Workers AI returned an empty weather summary");
    }

    return Response.json({ summary: summary.trim() });
  } catch (error) {
    console.error("Weather summary: Error generating summary", error);
    return Response.json(
      { error: "Unable to generate weather summary" },
      { status: 500 },
    );
  }
}
