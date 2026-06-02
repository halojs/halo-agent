import type { ServerCommandOptions } from "./command.ts";
import * as FileSystem from "@effect/platform/FileSystem";
import * as Path from "@effect/platform/Path";
import * as Config from "effect/Config";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as LogLevel from "effect/LogLevel";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as NodeOS from "node:os";
import { undefinedToOption } from "../utils.ts";

export const DEFAULT_PORT = 3603;
export const DEFAULT_CONFIG_DIR_NAME = ".halo";

export const RuntimeMode = Schema.Literal("web", "desktop");
export type RuntimeMode = typeof RuntimeMode.Type;

export const LogLevelLiteral: ReadonlyArray<LogLevel.Literal> = LogLevel.allLevels.map(
  // oxlint-disable-next-line no-underscore-dangle
  (level) => level._tag as LogLevel.Literal,
);

export class ServerConfig extends Context.Tag("@halo/server/Services/ServerConfig")<
  ServerConfig,
  ServerConfigShape
>() {}

export interface ServerConfigShape extends ServerPaths {
  readonly mode: RuntimeMode;
  readonly host: string | undefined;
  readonly port: number;
  readonly baseDir: string;
  readonly clientDir: string | undefined;
  readonly logLevel: LogLevel.Literal;
  readonly traceLevel: LogLevel.Literal;
  readonly traceTimingEnabled: boolean;
}

export interface ServerPaths {
  /**
   * 用户数据目录.
   *
   * 包含数据库、模型、设置等数据.
   *
   * @default `${baseDir}/userdata`
   */
  readonly userdataDir: string;
  /**
   * 附件目录.
   *
   * @default `${userdataDir}/attachments`
   */
  readonly attachmentsDir: string;
  /**
   * 知识库目录.
   *
   * @default `${baseDir}/knowledge-base`
   */
  readonly knowledgeBaseDir: string;
  /**
   * 会话目录.
   *
   * @default `${baseDir}/sessions`
   */
  readonly sessionsDir: string;
  /**
   * 扩展目录.
   *
   * @default `${baseDir}/extensions`
   */
  readonly extensionsDir: string;
  /**
   * 技能目录.
   *
   * @default `${baseDir}/skills`
   */
  readonly skillsDir: string;
  /**
   * 命令目录.
   *
   * @default `${baseDir}/commands`
   */
  readonly commandsDir: string;
  /**
   * 主题目录.
   *
   * @default `${baseDir}/themes`
   */
  readonly themesDir: string;
  /**
   * 日志目录.
   *
   * @default `${baseDir}/logs`
   */
  readonly logsDir: string;
  /**
   * 数据库文件路径.
   *
   * @default `${userdataDir}/db.sqlite`
   */
  readonly dbPath: string;
  /**
   * 模型文件路径.
   *
   * @default `${userdataDir}/models.json`
   */
  readonly modelsPath: string;
  /**
   * 设置文件路径.
   *
   * @default `${userdataDir}/settings.json`
   */
  readonly settingsPath: string;
  /**
   * 服务器日志文件路径.
   *
   * @default `${logsDir}/server.log`
   */
  readonly serverLogPath: string;
}

const EnvServerConfig = Config.all({
  mode: Schema.Config("HALO_MODE", RuntimeMode).pipe(
    Config.option,
    Config.map(Option.getOrUndefined),
  ),
  host: Config.string("HALO_HOST").pipe(Config.option, Config.map(Option.getOrUndefined)),
  port: Config.port("HALO_PORT").pipe(Config.option, Config.map(Option.getOrUndefined)),
  haloHome: Config.string("HALO_HOME").pipe(Config.option, Config.map(Option.getOrUndefined)),
  logLevel: Config.literal(...LogLevelLiteral)("HALO_LOG_LEVEL").pipe(Config.withDefault("Info")),
  traceMinLevel: Config.literal(...LogLevelLiteral)("HALO_TRACE_MIN_LEVEL").pipe(
    Config.withDefault("Info"),
  ),
  traceTimingEnabled: Config.boolean("HALO_TRACE_TIMING_ENABLED").pipe(Config.withDefault(true)),
});

const resolveServerPath = Effect.fn(function* (
  baseDir: ServerConfigShape["baseDir"],
): Effect.fn.Return<ServerPaths, never, Path.Path> {
  const { join } = yield* Path.Path;
  const userdataDir = join(baseDir, "userdata");
  const logsDir = join(baseDir, "logs");

  return {
    /** `~/.halo/userdata` */
    userdataDir,
    /** `~/.halo/userdata/attachments` */
    attachmentsDir: join(userdataDir, "attachments"),
    /** `~/.halo/userdata/knowledge-base` */
    knowledgeBaseDir: join(userdataDir, "knowledge-base"),
    /** `~/.halo/userdata/db.sqlite` */
    dbPath: join(userdataDir, "db.sqlite"),
    /** `~/.halo/userdata/models.json` */
    modelsPath: join(userdataDir, "models.json"),
    /** `~/.halo/userdata/settings.json` */
    settingsPath: join(userdataDir, "settings.json"),
    /** `~/.halo/logs` */
    logsDir,
    /** `~/.halo/logs/server.log` */
    serverLogPath: join(logsDir, "server.log"),
    /** `~/.halo/sessions` */
    sessionsDir: join(baseDir, "sessions"),
    /** `~/.halo/extensions` */
    extensionsDir: join(baseDir, "extensions"),
    /** `~/.halo/skills` */
    skillsDir: join(baseDir, "skills"),
    /** `~/.halo/commands` */
    commandsDir: join(baseDir, "commands"),
    /** `~/.halo/themes` */
    themesDir: join(baseDir, "themes"),
  };
});

const ensureServerDirectories = Effect.fn(function* (serverPaths: ServerPaths) {
  const { makeDirectory } = yield* FileSystem.FileSystem;
  const { dirname } = yield* Path.Path;

  yield* Effect.all([
    makeDirectory(serverPaths.userdataDir, { recursive: true }),
    makeDirectory(serverPaths.attachmentsDir, { recursive: true }),
    makeDirectory(serverPaths.sessionsDir, { recursive: true }),
    makeDirectory(serverPaths.extensionsDir, { recursive: true }),
    makeDirectory(serverPaths.skillsDir, { recursive: true }),
    makeDirectory(serverPaths.commandsDir, { recursive: true }),
    makeDirectory(serverPaths.themesDir, { recursive: true }),
    makeDirectory(serverPaths.logsDir, { recursive: true }),
    makeDirectory(dirname(serverPaths.dbPath), { recursive: true }),
    makeDirectory(dirname(serverPaths.modelsPath), { recursive: true }),
    makeDirectory(dirname(serverPaths.settingsPath), { recursive: true }),
    makeDirectory(dirname(serverPaths.serverLogPath), { recursive: true }),
  ]);
});

const expandHomePath = Effect.fn(function* (input: string) {
  const { join } = yield* Path.Path;
  if (input === "~") {
    return NodeOS.homedir();
  }
  if (input.startsWith("~/") || input.startsWith("~\\")) {
    return join(NodeOS.homedir(), input.slice(2));
  }
  return input;
});

const resolveHomeDir = Effect.fn(function* (input: string | undefined) {
  const { join, resolve } = yield* Path.Path;
  if (!input || input.trim().length === 0) {
    return join(NodeOS.homedir(), DEFAULT_CONFIG_DIR_NAME);
  }
  return resolve(yield* expandHomePath(input.trim()));
});

const resolveClientDirectory = Effect.fn(function* () {
  const { join, resolve } = yield* Path.Path;
  const { exists } = yield* FileSystem.FileSystem;

  const desktopClient = resolve(join(import.meta.dirname, "client"));
  const desktopStat = yield* exists(join(desktopClient, "index.html")).pipe(
    Effect.orElseSucceed(() => false),
  );
  if (desktopStat) {
    return desktopClient;
  }

  const webClient = resolve(join(import.meta.dirname, "../../web/dist"));
  const webStat = yield* exists(join(webClient, "index.html")).pipe(
    Effect.orElseSucceed(() => false),
  );
  if (webStat) {
    return webClient;
  }

  return undefined;
});

/**
 * 生成服务器配置
 *
 * @category Services
 */
export const makeServerConfig = (
  options: ServerCommandOptions,
  cliLogLevel: Option.Option<LogLevel.Literal>,
) =>
  Effect.gen(function* () {
    const env = yield* EnvServerConfig;
    const normalizedOptions = {
      cwd: options.cwd ?? Option.none(),
      mode: options.mode ?? Option.none(),
      host: options.host ?? Option.none(),
      port: options.port ?? Option.none(),
      baseDir: options.baseDir ?? Option.none(),
    };

    const mode: RuntimeMode = Option.getOrElse(
      Option.firstSomeOf([normalizedOptions.mode, undefinedToOption(env.mode)]),
      () => "web",
    );
    const host = Option.getOrElse(
      Option.firstSomeOf([normalizedOptions.host, undefinedToOption(env.host)]),
      () => (mode === "desktop" ? "127.0.0.1" : undefined),
    );
    const port = yield* Option.match(
      Option.firstSomeOf([normalizedOptions.port, undefinedToOption(env.port)]),
      {
        onSome: (value) => Effect.succeed(value),
        onNone: () => Effect.succeed(DEFAULT_PORT),
      },
    );
    const baseDir = yield* resolveHomeDir(
      Option.getOrUndefined(
        Option.firstSomeOf([normalizedOptions.baseDir, undefinedToOption(env.haloHome)]),
      ),
    );
    const serverPaths = yield* resolveServerPath(baseDir);
    yield* ensureServerDirectories(serverPaths);
    const clientDir = yield* resolveClientDirectory();
    const logLevel = Option.getOrElse(cliLogLevel, () => env.logLevel);

    const config: ServerConfigShape = {
      logLevel,
      traceLevel: env.traceMinLevel,
      traceTimingEnabled: env.traceTimingEnabled,
      mode,
      host,
      port,
      baseDir,
      clientDir,
      ...serverPaths,
    };
    return config;
  });
