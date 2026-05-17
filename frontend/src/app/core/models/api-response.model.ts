/** API envelope added by Nest `TransformResponseInterceptor`. */
export interface ApiEnvelope<T> {
  statusCode: number;
  message?: string;
  data: T;
}
