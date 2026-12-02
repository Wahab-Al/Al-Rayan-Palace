export interface GatePageOptions {
  readonly csrfToken: string;
  readonly next: string;
  readonly error?: string | null;
}

const HTML_ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/** Escapes text for use in HTML element content and quoted attributes. */
export function escapeHtml(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, (character) => HTML_ESCAPES[character] ?? '');
}

const STYLES = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    min-height: 100vh;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px;
    background: #14120f;
    color: #f4efe6;
    font-family: "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  }
  main {
    width: 100%;
    max-width: 380px;
    padding: 32px 28px;
    border: 1px solid rgba(201, 162, 74, 0.35);
    border-radius: 14px;
    background: #1c1915;
    box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
  }
  h1 {
    margin: 0 0 6px;
    font-size: 1.4rem;
    letter-spacing: 0.01em;
  }
  .subtitle {
    margin: 0 0 22px;
    font-size: 0.85rem;
    line-height: 1.5;
    color: #b8ac97;
  }
  label {
    display: block;
    margin-bottom: 8px;
    font-size: 0.8rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #c9a24a;
  }
  input[type="password"] {
    width: 100%;
    padding: 12px 14px;
    border: 1px solid rgba(201, 162, 74, 0.4);
    border-radius: 9px;
    background: #14120f;
    color: #f4efe6;
    font-size: 1rem;
  }
  input[type="password"]:focus {
    outline: 2px solid #c9a24a;
    outline-offset: 1px;
  }
  button {
    width: 100%;
    margin-top: 18px;
    padding: 12px 16px;
    border: 0;
    border-radius: 9px;
    background: #c9a24a;
    color: #1a1611;
    font-size: 0.95rem;
    font-weight: 600;
    cursor: pointer;
  }
  button:hover { background: #d9b45f; }
  .error {
    margin: 0 0 18px;
    padding: 10px 12px;
    border: 1px solid rgba(214, 92, 92, 0.6);
    border-radius: 9px;
    background: rgba(214, 92, 92, 0.12);
    font-size: 0.85rem;
    color: #f0b4b4;
  }
  .back {
    display: inline-block;
    margin-top: 22px;
    font-size: 0.8rem;
    color: #9c9182;
    text-decoration: none;
  }
  .back:hover { color: #c9a24a; }
`;

/**
 * Renders the standalone gate page.
 *
 * The page is plain server-rendered HTML with no scripts and no external
 * resources, so it works before any Angular bundle is downloaded.
 */
export function renderGatePage(options: GatePageOptions): string {
  const error = options.error
    ? `<p class="error" role="alert">${escapeHtml(options.error)}</p>`
    : '';

  return `<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Admin Access</title>
<style>${STYLES}</style>
</head>
<body>
<main>
<h1>Admin Access</h1>
<p class="subtitle" lang="ar" dir="rtl">أدخل رمز الوصول للمتابعة</p>
${error}
<form method="post" action="/admin/gate" autocomplete="off">
<input type="hidden" name="csrf" value="${escapeHtml(options.csrfToken)}">
<input type="hidden" name="next" value="${escapeHtml(options.next)}">
<label for="code">Access code</label>
<input id="code" name="code" type="password" required autofocus maxlength="512" autocomplete="current-password">
<button type="submit">Continue</button>
</form>
<a class="back" href="/">Back to store</a>
</main>
</body>
</html>`;
}
