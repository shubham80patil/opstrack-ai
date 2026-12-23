import { ZodError } from "zod";
export function fail(status, message) {
  throw Object.assign(new Error(message), { publicStatus: status });
}
export function handleError(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.publicStatus)
    return res.status(error.publicStatus).json({ error: error.message });
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    return res
      .status(400)
      .json({
        error: [issue.path.join("."), issue.message]
          .filter(Boolean)
          .join(" · "),
      });
  }
  if (error.type === "entity.parse.failed")
    return res.status(400).json({ error: "Invalid JSON body." });
  if (error.status === 413)
    return res.status(413).json({ error: "Request too large." });
  if (error.name === "VersionError" || error.name === "DocumentNotFoundError")
    return res
      .status(409)
      .json({ error: "This incident changed. Refresh and try again." });
  if (error.code === 11000)
    return res.status(409).json({ error: "That email is already registered." });
  console.error("Request failed", req.method, error.name);
  res
    .status(500)
    .json({ error: "Could not complete the request. Please try again." });
}
