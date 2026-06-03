import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import { Argument, Command, Flag, GlobalFlag } from "effect/unstable/cli";
import { makeServerConfig, RuntimeMode } from "./config.ts";

export interface ServerCommandFlags {
  readonly cwd: Option.Option<string>;
  readonly mode: Option.Option<RuntimeMode>;
  readonly host: Option.Option<string>;
  readonly port: Option.Option<number>;
  readonly baseDir: Option.Option<string>;
}

export const startServerCommandFlags = {
  cwd: Argument.string("cwd").pipe(
    Argument.withDescription("Current working directory path."),
    Argument.optional,
  ),
  mode: Flag.choice("mode", RuntimeMode.literals).pipe(
    Flag.withDescription("Runtime mode. `desktop` keeps loopback defaults unless overridden."),
    Flag.optional,
  ),
  host: Flag.string("host").pipe(
    Flag.withDescription("Host/interface to bind. (equivalent to `HALO_HOST`)."),
    Flag.optional,
  ),
  port: Flag.integer("port").pipe(
    Flag.withDescription("Port for the HTTP/WebSocket server. (equivalent to `HALO_PORT`)."),
    Flag.optional,
  ),
  baseDir: Flag.string("base-dir").pipe(
    Flag.withDescription("Base directory path (equivalent to `HALO_HOME`)."),
    Flag.optional,
  ),
};

export const runServerCommand = (flags: ServerCommandFlags) =>
  Effect.gen(function* () {
    const logLevel = yield* GlobalFlag.LogLevel;
    const config = yield* makeServerConfig(flags, logLevel);

    console.log(config);
  });

/**
 * 启动服务器命令.
 *
 * @category Commands
 */
export const startCommand = Command.make("start", startServerCommandFlags).pipe(
  Command.withDescription("Run the Halo server."),
  Command.withHandler((flags) => runServerCommand(flags)),
);
