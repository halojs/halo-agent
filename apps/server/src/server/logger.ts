import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Logger from "effect/Logger";
import * as References from "effect/References";
import { ServerConfig } from "./config.ts";

/**
 * 服务器日志层
 *
 * @category Layers
 */
export const ServerLoggerLive = Layer.unwrap(
  Effect.gen(function* () {
    const config = yield* ServerConfig;
    const minimumLogLevelLayer = Layer.succeed(References.MinimumLogLevel, config.logLevel);
    const loggerLayer = Logger.layer([Logger.consolePretty(), Logger.tracerLogger], {
      mergeWithExisting: false,
    });

    return Layer.mergeAll(minimumLogLevelLayer, loggerLayer);
  }),
);
