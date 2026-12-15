export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/analytics") {
      return new Response(null, { status: 404 });
    }
    if (request.method !== "POST") {
      return new Response(null, { status: 405, headers: { Allow: "POST" } });
    }
    const type = request.headers.get("content-type")?.split(";")[0].trim();
    if (type?.toLowerCase() !== "application/json") {
      return new Response(null, { status: 415 });
    }

    let payload;
    try {
      const decoder = new TextDecoder();
      let body = "";
      let size = 0;
      for await (const chunk of request.body ?? []) {
        size += chunk.byteLength;
        if (size > 1024) return new Response(null, { status: 413 });
        body += decoder.decode(chunk, { stream: true });
      }
      payload = JSON.parse(body + decoder.decode());
    } catch {
      return new Response(null, { status: 400 });
    }

    const { event, timestamp } = payload ?? {};
    if (event !== "pwa_installed" || typeof timestamp !== "string" ||
        !Number.isFinite(Date.parse(timestamp)) ||
        new Date(timestamp).toISOString() !== timestamp) {
      return new Response(null, { status: 400 });
    }

    try {
      await env.DB.prepare("INSERT INTO installs (installed_at) VALUES (?)")
        .bind(timestamp).run();
      return new Response(null, { status: 204 });
    } catch (error) {
      console.error("Could not save install event", error);
      return new Response(null, { status: 500 });
    }
  },
};
