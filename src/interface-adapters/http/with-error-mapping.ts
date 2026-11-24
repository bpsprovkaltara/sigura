import { toErrorResponse } from "./error-response";

export type RouteOperation = (request: Request) => Promise<Response>;
export type ContextRouteOperation<C> = (request: Request, context: C) => Promise<Response>;

/** Handler statis (tanpa konteks) mengembalikan `RouteOperation`; rute dinamis membawa konteksnya. */
type MappedOperation<C> = [C] extends [undefined] ? RouteOperation : ContextRouteOperation<C>;

/**
 * Satu tanda tangan untuk rute statis (hanya `request`) dan dinamis (`{ params }` Next):
 * konteks diteruskan ke operasi, error tetap dipetakan `toErrorResponse`. Dua overload
 * terpisah tidak dipakai karena TS gagal memberi tipe konteks pada `request` saat
 * overload pertama memiliki lebih sedikit parameter dari arrow yang diberikan.
 */
export function withErrorMapping<C = undefined>(
  operation: (request: Request, context: C) => Promise<Response>,
): MappedOperation<C> {
  return (async (request: Request, context: C): Promise<Response> => {
    try {
      return await operation(request, context);
    } catch (error) {
      return toErrorResponse(error);
    }
  }) as unknown as MappedOperation<C>;
}
