import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as LogLevel from "effect/LogLevel";
import { ServerConfig } from "./config.ts";

/**
 * 服务器日志层
 *
 * @category Layers
 */
export const ServerLoggerLive = Layer.unwrapScoped(
  Effect.gen(function* () {
    const config = yield* ServerConfig;
    const minimumLogLevelLayer = Logger.minimumLogLevel(LogLevel.fromLiteral(config.logLevel));
    const baseLogger = Logger.replace(Logger.defaultLogger, Logger.prettyLogger());
    const loggerLayer = LogLevel.greaterThan(LogLevel.fromLiteral(config.traceLevel), LogLevel.None)
      ? Layer.merge(baseLogger, Logger.add(Logger.tracerLogger))
      : baseLogger;

    return Layer.mergeAll(minimumLogLevelLayer, loggerLayer);
  }),
);
