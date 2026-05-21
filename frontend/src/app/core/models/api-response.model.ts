/** API envelope added by Nest `TransformResponseInterceptor`. */
export interface ApiEnvelope<T> {
  statusCode: number;
  message?: string;
  data: T;
}

/** Paginated list envelope — same envelope shape with extra pagination fields. */
export interface PagedResponse<T> extends ApiEnvelope<T[]> {
  total: number;
  page: number;
  limit: number;
}
