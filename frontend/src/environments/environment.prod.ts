/**
 * Production environment — API base used by HttpClient.
 *
 * Empty string (`''`): same origin as the browser (host serving the SPA). Your
 * reverse proxy must route paths like `/tenants`, `/auth`, `/tenant-document-types`
 * to Nest, or `/api/**` → API with `environment.apiUrl = '/api'` + matching proxy/build.
 *
 * Prefer an explicit absolute URL (`https://api.example.com`) if the UI and API live on different hosts.
 */
export const environment = {
  production: true,
  apiUrl: '',
};
