import { toErrorResponse } from "./error-response";

export type RouteOperation = (request: Request) => Promise<Response>;

export function withErrorMapping(operation: RouteOperation): RouteOperation {
  return async (request) => {
    try {
      return await operation(request);
    } catch (error) {
      return toErrorResponse(error);
    }
  };
}
