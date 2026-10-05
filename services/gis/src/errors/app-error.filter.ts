import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from "@nestjs/common";
import type { Response } from "express";
import { AppError } from "@/core/errors/app-error";

const statusByCode = {
    VALIDATION: HttpStatus.BAD_REQUEST,
    UNAUTHORIZED: HttpStatus.UNAUTHORIZED,
    FORBIDDEN: HttpStatus.FORBIDDEN,
    NOT_FOUND: HttpStatus.NOT_FOUND,
    GONE: HttpStatus.GONE,
    CONFLICT: HttpStatus.CONFLICT,
    PAYLOAD_TOO_LARGE: HttpStatus.PAYLOAD_TOO_LARGE,
    INTERNAL: HttpStatus.INTERNAL_SERVER_ERROR,
} as const;

@Catch(AppError)
export class AppErrorFilter implements ExceptionFilter {
    catch(exception: AppError, host: ArgumentsHost): void {
        const response = host.switchToHttp().getResponse<Response>();
        const status = statusByCode[exception.code];
        response.status(status).json({
            statusCode: status,
            error: exception.code,
            message: status === HttpStatus.INTERNAL_SERVER_ERROR ? "Terjadi kesalahan internal" : exception.message,
        });
    }
}
