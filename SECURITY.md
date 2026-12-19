# Security Policy

## Reporting a vulnerability

Please do **not** open a public issue for security vulnerabilities. Report them via [GitHub Security Advisories](../../security/advisories/new) or by contacting the maintainer directly.

## Scope & notes

- API keys live only in `backend/.env` (gitignored). Never commit credentials.
- Task/tool APIs require `Authorization: Bearer <AUTH_TOKEN>` outside development defaults.
- File tools are sandboxed to `WORKSPACE_DIR`; HTTP tool blocks internal hosts; browser automation honors `ALLOWED_BROWSER_DOMAINS`.
- There is intentionally no shell-execution tool.
