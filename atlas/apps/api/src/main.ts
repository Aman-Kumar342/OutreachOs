import "reflect-metadata";
import { config as loadEnv } from "dotenv";
import { resolve } from "node:path";
// Load the repo-root .env so `pnpm dev` works directly (does not override already-set env vars).
loadEnv({ path: resolve(__dirname, "../../../.env") });
import { NestFactory } from "@nestjs/core";
import { SwaggerModule, DocumentBuilder } from "@nestjs/swagger";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { AtlasConfigService } from "./config/config.service";

// Keep the dev server alive even if a background BullMQ job throws an
// unexpected error (e.g. a flaky Apify/DeepSeek call). Log it, don't die.
process.on("unhandledRejection", (reason) => {
  console.error("[atlas-api] UNHANDLED REJECTION (kept alive):", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[atlas-api] UNCAUGHT EXCEPTION (kept alive):", err);
});

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ["error", "warn", "log"] });

  const config = app.get(AtlasConfigService);

  // Security headers (CSP disabled — this is a JSON API + Swagger, not an HTML app).
  app.use(helmet({ contentSecurityPolicy: false, crossOriginResourcePolicy: false }));
  // Trust the first proxy so rate-limiting sees the real client IP behind a CDN/LB.
  app.getHttpAdapter().getInstance().set("trust proxy", 1);
  // Cap request body size to blunt large-payload DoS.
  app.useBodyParser?.("json", { limit: "1mb" });

  // Allow both localhost and 127.0.0.1 origins in dev.
  app.enableCors({
    origin: [config.corsOrigin, "http://localhost:3000", "http://127.0.0.1:3000"],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle("ATLAS API")
    .setDescription("AI Agency Operating System — backend API")
    .setVersion("1.0")
    .addBearerAuth()
    .build();
  const doc = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("docs", app, doc);

  const port = config.port;
  await app.listen(port);
  console.log(`[atlas-api] running on http://localhost:${port}`);
  console.log(`[atlas-api] swagger docs at http://localhost:${port}/docs`);
  console.log(`[atlas-api] health at http://localhost:${port}/health`);
}

bootstrap();
