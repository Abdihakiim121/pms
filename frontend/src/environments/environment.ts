/**
 * Dev environment — calls the Nest backend directly at `http://localhost:3000`.
 *
 * Backend CORS is open (`origin: true, credentials: true`), so cross-origin
 * requests from the Angular dev server (port 4200) succeed without the proxy.
 *
 * If you ever want to go back to a same-origin / proxied setup, set
 * `apiUrl: '/api'` here and ensure `proxy.conf.json` is wired in `angular.json`.
 */
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000',
};
