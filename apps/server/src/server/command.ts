import { Args, Command, Options } from "@effect/cli";
import * as Effect from "effect/Effect";
import * as FiberRef from "effect/FiberRef";
import * as Option from "effect/Option";
import { makeServerConfig, RuntimeMode } from "./config.ts";

export interface ServerCommandOptions {
  readonly cwd: Option.Option<string>;
  readonly mode: Option.Option<RuntimeMode>;
  readonly host: Option.Option<string>;
  readonly port: Option.Option<number>;
  readonly baseDir: Option.Option<string>;
}

export const startServerCommandOptions = {
  cwd: Args.text({ name: "cwd" }).pipe(
    Args.withDescription("Current working directory path."),
    Args.optional,
  ),
  mode: Options.choice("mode", RuntimeMode.literals).pipe(
    Options.withDescription("Runtime mode. `desktop` keeps loopback defaults unless overridden."),
    Options.optional,
  ),
  host: Options.text("host").pipe(
    Options.withDescription("Host/interface to bind. (equivalent to `HALO_HOST`)."),
    Options.optional,
  ),
  port: Options.integer("port").pipe(
    Options.withDescription("Port for the HTTP/WebSocket server. (equivalent to `HALO_PORT`)."),
    Options.optional,
  ),
  baseDir: Options.text("base-dir").pipe(
    Options.withDescription("Base directory path (equivalent to `HALO_HOME`)."),
    Options.optional,
  ),
};

export const runServerCommand = (options: ServerCommandOptions) =>
  Effect.gen(function* () {
    const logLevel = yield* FiberRef.get(FiberRef.currentMinimumLogLevel);
    // oxlint-disable-next-line no-underscore-dangle
    const config = yield* makeServerConfig(options, Option.some(logLevel._tag));

    console.log(config);
  });

/**
 * 启动服务器命令.
 *
 * @category Commands
 */
export const startCommand = Command.make("start", startServerCommandOptions).pipe(
  Command.withDescription("Run the Halo server."),
  Command.withHandler((options) => runServerCommand(options)),
);
