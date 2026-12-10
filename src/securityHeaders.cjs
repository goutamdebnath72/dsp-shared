// src/securityHeaders.cjs   (dsp-shared, read by next.config of ESS and IMS; plain CommonJS because a Next config cannot load TypeScript)
//
// THE ONE LIST OF SECURITY HEADERS. None of them changes what a page does or how fast it comes:
//  - Strict-Transport-Security: the browser uses https only, for two years;
//  - X-Content-Type-Options: a file is what its Content-Type says (no guessing a script out of a picture or a PDF);
//  - X-Frame-Options: another site cannot put the app in a frame (clickjacking); DENY unless an app frames its own files (then SAMEORIGIN);
//  - Referrer-Policy: another site is told only the address's origin, never the path or the search words;
//  - Permissions-Policy: the page cannot ask for the camera, microphone, location, payment or USB;
//  - Content-Security-Policy: scripts, styles, pictures, fonts and requests may come only from the app itself. 'unsafe-inline' stays for scripts because Next writes small inline scripts to start the page; 'unsafe-eval' and ws: are added in development only
//    (React's dev tools and hot reload need them). No outside request, no frame may hold the app, no plug-in object runs, a form may post only to the app itself.
//
// In a next.config:   const { securityHeaders } = require("dsp-shared/securityHeaders");      (a .mjs config: import securityHeaders from "dsp-shared/securityHeaders"; const { securityHeaders: list } = securityHeaders;)
//   securityHeaders({ dev })                                    the full list for every page
//   securityHeaders({ dev, frame: "SAMEORIGIN", csp: false })   a route that the app itself frames (and sets its own policy)
// Exports: contentSecurityPolicy, securityHeaders.

function contentSecurityPolicy({ dev = false, frameAncestors = "'none'" } = {}) {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");
}

function securityHeaders({ dev = false, frame = "DENY", csp = true } = {}) {
  const list = [
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: frame },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  ];
  if (csp) list.push({ key: "Content-Security-Policy", value: contentSecurityPolicy({ dev, frameAncestors: frame === "DENY" ? "'none'" : "'self'" }) });
  return list;
}

module.exports = { contentSecurityPolicy, securityHeaders };
