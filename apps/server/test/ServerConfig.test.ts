import type { ServerCommandOptions } from "../src/server/command";
import { FileSystem, Path } from "@effect/platform";
import { NodeContext } from "@effect/platform-node";
import { expect, it } from "@effect/vitest";
import * as ConfigError from "effect/ConfigError";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as NodeOS from "node:os";
import { DEFAULT_CONFIG_DIR_NAME, DEFAULT_PORT, makeServerConfig } from "../src/server/config";

type ConfigEntry = readonly [string, string];

const withConfig =
  (entries: ReadonlyArray<ConfigEntry>) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    effect.pipe(Effect.withConfigProvider(ConfigProvider.fromMap(new Map(entries))));

const defaultCommandOptions: ServerCommandOptions = {
  cwd: Option.none(),
  mode: Option.none(),
  host: Option.none(),
  port: Option.none(),
  baseDir: Option.none(),
};

const loadServerConfig = (entries: ReadonlyArray<ConfigEntry> = []) =>
  makeServerConfig(defaultCommandOptions, Option.none()).pipe(withConfig(entries));

const loadServerConfigWithOptions = (
  options: Partial<ServerCommandOptions>,
  entries: ReadonlyArray<ConfigEntry> = [],
) =>
  makeServerConfig(
    {
      ...defaultCommandOptions,
      ...options,
    },
    Option.none(),
  ).pipe(withConfig(entries));

const resolveWithTempHome = (entries: ReadonlyArray<ConfigEntry> = []) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const home = yield* fs.makeTempDirectoryScoped({ prefix: "halo-config-" });
    return yield* loadServerConfig([["HALO_HOME", home], ...entries]);
  });

it.layer(NodeContext.layer)("ServerConfig", (it) => {
  it.scoped("uses default values when env is unset", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome();
      expect(config.port).toBe(DEFAULT_PORT);
      expect(config.mode).toBe("web");
      expect(config.host).toBeUndefined();
      expect(config.logLevel).toBe("Info");
      expect(config.traceLevel).toBe("Info");
      expect(config.traceTimingEnabled).toBe(true);
    }),
  );

  it.scoped("uses HALO_LOG_LEVEL from config", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_LOG_LEVEL", "Debug"]]);
      expect(config.logLevel).toBe("Debug");
    }),
  );

  it.scoped("uses HALO_TRACE_MIN_LEVEL from config", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_TRACE_MIN_LEVEL", "None"]]);
      expect(config.traceLevel).toBe("None");
    }),
  );

  it.scoped("uses HALO_TRACE_TIMING_ENABLED from config", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_TRACE_TIMING_ENABLED", "false"]]);
      expect(config.traceTimingEnabled).toBe(false);
    }),
  );

  it.scoped("uses HALO_PORT from config", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_PORT", "9090"]]);
      expect(config.port).toBe(9090);
    }),
  );

  it.scoped("uses desktop mode default host", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_MODE", "desktop"]]);
      expect(config.mode).toBe("desktop");
      expect(config.host).toBe("127.0.0.1");
    }),
  );

  it.scoped("uses HALO_HOST over desktop default host", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([
        ["HALO_MODE", "desktop"],
        ["HALO_HOST", "0.0.0.0"],
      ]);
      expect(config.host).toBe("0.0.0.0");
    }),
  );

  it.scoped("prefers CLI options over env config", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fs = yield* FileSystem.FileSystem;
      const envBaseDir = yield* fs.makeTempDirectoryScoped({ prefix: "halo-env-home-" });
      const cliBaseDir = yield* fs.makeTempDirectoryScoped({ prefix: "halo-cli-home-" });
      const config = yield* loadServerConfigWithOptions(
        {
          mode: Option.some("web"),
          host: Option.some("127.0.0.2"),
          port: Option.some(3789),
          baseDir: Option.some(cliBaseDir),
        },
        [
          ["HALO_MODE", "desktop"],
          ["HALO_HOST", "0.0.0.0"],
          ["HALO_PORT", "9090"],
          ["HALO_HOME", envBaseDir],
        ],
      );

      expect(config.mode).toBe("web");
      expect(config.host).toBe("127.0.0.2");
      expect(config.port).toBe(3789);
      expect(config.baseDir).toBe(path.resolve(cliBaseDir));
    }),
  );

  it.scoped("resolves paths under HALO_HOME", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fs = yield* FileSystem.FileSystem;
      const home = yield* fs.makeTempDirectoryScoped({ prefix: "halo-config-" });
      const config = yield* loadServerConfig([["HALO_HOME", home]]);
      expect(config.baseDir).toBe(path.resolve(home));
      expect(config.userdataDir).toBe(path.join(config.baseDir, "userdata"));
      expect(config.dbPath).toBe(path.join(config.baseDir, "userdata", "db.sqlite"));
    }),
  );

  it.effect("uses default home directory under user homedir", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const config = yield* loadServerConfig();
      expect(config.baseDir).toBe(path.join(NodeOS.homedir(), DEFAULT_CONFIG_DIR_NAME));
    }),
  );

  it.effect("expands HALO_HOME with ~ prefix", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const config = yield* loadServerConfig([["HALO_HOME", "~/halo-config-home"]]);
      expect(config.baseDir).toBe(path.resolve(path.join(NodeOS.homedir(), "halo-config-home")));
    }),
  );

  it.effect("trims HALO_HOME before resolving path", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const config = yield* loadServerConfig([["HALO_HOME", "   ~/halo-config-trimmed   "]]);
      expect(config.baseDir).toBe(path.resolve(path.join(NodeOS.homedir(), "halo-config-trimmed")));
    }),
  );

  it.scoped("creates server directories under HALO_HOME", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const config = yield* resolveWithTempHome();
      expect(yield* fs.exists(config.userdataDir)).toBe(true);
      expect(yield* fs.exists(config.attachmentsDir)).toBe(true);
      expect(yield* fs.exists(config.logsDir)).toBe(true);
    }),
  );

  it.scoped("resolves server paths under HALO_HOME", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fs = yield* FileSystem.FileSystem;
      const homeDir = yield* fs.makeTempDirectoryScoped({ prefix: "halo-paths-" });
      const config = yield* loadServerConfig([["HALO_HOME", homeDir]]);
      expect(config.userdataDir).toBe(path.join(homeDir, "userdata"));
      expect(config.dbPath).toBe(path.join(homeDir, "userdata", "db.sqlite"));
      expect(config.modelsPath).toBe(path.join(homeDir, "userdata", "models.json"));
      expect(config.settingsPath).toBe(path.join(homeDir, "userdata", "settings.json"));
    }),
  );

  it.scoped("fails with ConfigError for invalid HALO_MODE", () =>
    Effect.gen(function* () {
      const error = yield* resolveWithTempHome([["HALO_MODE", "invalid"]]).pipe(Effect.flip);
      expect(ConfigError.isConfigError(error)).toBe(true);
    }),
  );

  it.scoped("fails with ConfigError for invalid HALO_PORT", () =>
    Effect.gen(function* () {
      const error = yield* resolveWithTempHome([["HALO_PORT", "not-a-port"]]).pipe(Effect.flip);
      expect(ConfigError.isConfigError(error)).toBe(true);
    }),
  );

  it.scoped("fails with ConfigError for invalid HALO_TRACE_MIN_LEVEL", () =>
    Effect.gen(function* () {
      const error = yield* resolveWithTempHome([["HALO_TRACE_MIN_LEVEL", "invalid"]]).pipe(
        Effect.flip,
      );
      expect(ConfigError.isConfigError(error)).toBe(true);
    }),
  );

  it.scoped("fails with ConfigError for invalid HALO_TRACE_TIMING_ENABLED", () =>
    Effect.gen(function* () {
      const error = yield* resolveWithTempHome([["HALO_TRACE_TIMING_ENABLED", "not-bool"]]).pipe(
        Effect.flip,
      );
      expect(ConfigError.isConfigError(error)).toBe(true);
    }),
  );
});
