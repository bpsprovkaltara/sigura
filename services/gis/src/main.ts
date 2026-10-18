import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { ValidationPipe } from "@nestjs/common";
import compression from "compression";
import { AppModule } from "./app.module";
import { AppErrorFilter } from "./errors/app-error.filter";

async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    app.enableCors();
    app.use(compression()); // GeoJSON SLS se-provinsi: 3,7MB → ~1MB gzip
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.useGlobalFilters(new AppErrorFilter());
    const port = process.env.PORT ?? 4000;
    await app.listen(port);
    console.log(`SIGURA GIS service listening on :${port}`);
}

bootstrap();
