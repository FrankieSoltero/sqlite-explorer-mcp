# Mistakes and Fixes

A running log of bugs, root causes, fixes, and lessons.

## 2026-06-14 — Every POST /mcp on the Streamable HTTP transport returned 500 (Express HTML error page); stderr: 'InternalServerError: stream is not readable' from body-parser.

- **Symptom:** Every POST /mcp on the Streamable HTTP transport returned 500 (Express HTML error page); stderr: 'InternalServerError: stream is not readable' from body-parser.
- **Root cause:** createMcpExpressApp() from @modelcontextprotocol/sdk already installs express.json(); the code added a SECOND app.use(express.json({limit})), so the second parser tried to read an already-consumed request stream.
- **Fix:** Stopped using createMcpExpressApp; built the Express app by hand: DNS-rebinding middleware (localhostHostValidation / hostHeaderValidation) + a single express.json({ limit: '1mb' }). Auth then returns 401/200 correctly.
- **Lesson:** createMcpExpressApp() is a batteries-included helper that ALREADY does body parsing + host validation. Either use it alone, or build the app manually — never layer a second express.json() on top, and consult the helper's source before composing middleware.
- **Regression test:** End-to-end HTTP check: 401 without/with wrong bearer, 200 + initialize result with the correct bearer, 405 on GET /mcp, 200 on /healthz.
