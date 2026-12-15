// Share the Worker handler and Wrangler's local D1 state with Vite.
module.exports = function configureAnalytics(server) {
  let platform;
  server.httpServer?.once("close", () => platform?.then(({ dispose }) => dispose()));
  server.middlewares.use(async (req, res, next) => {
    if (req.url.split("?")[0] !== "/api/analytics") return next();
    try {
      const { default: worker } = await import("./worker.mjs");
      platform ??= import("wrangler").then(({ getPlatformProxy }) =>
        getPlatformProxy({ remoteBindings: false })
      );
      const { env } = await platform;
      const request = new Request("http://localhost" + req.url, {
        method: req.method,
        headers: req.headers,
        ...(req.method === "POST" && { body: req, duplex: "half" }),
      });
      const response = await worker.fetch(request, env);
      res.writeHead(response.status, Object.fromEntries(response.headers)).end();
    } catch (error) {
      next(error);
    }
  });
};
