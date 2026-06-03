import type { ServerCommandFlags } from "../src/server/command.ts";
import { NodeServices } from "@effect/platform-node";
import { assert, it } from "@effect/vitest";
import * as Config from "effect/Config";
import * as ConfigProvider from "effect/ConfigProvider";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as NodeOS from "node:os";
import { DEFAULT_CONFIG_DIR_NAME, DEFAULT_PORT, makeServerConfig } from "../src/server/config.ts";

type ConfigEntry = readonly [string, string];

const envFromEntries = (entries: ReadonlyArray<ConfigEntry>): Record<string, string> =>
  Object.fromEntries(entries);

const withConfig =
  (entries: ReadonlyArray<ConfigEntry>) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    Effect.provide(
      effect,
      ConfigProvider.layer(ConfigProvider.fromEnv({ env: envFromEntries(entries) })),
    );

const defaultCommandFlags: ServerCommandFlags = {
  cwd: Option.none(),
  mode: Option.none(),
  host: Option.none(),
  port: Option.none(),
  baseDir: Option.none(),
};

const loadServerConfig = (entries: ReadonlyArray<ConfigEntry> = []) =>
  makeServerConfig(defaultCommandFlags, Option.none()).pipe(withConfig(entries));

const loadServerConfigWithOptions = (
  options: Partial<ServerCommandFlags>,
  entries: ReadonlyArray<ConfigEntry> = [],
) =>
  makeServerConfig(
    {
      ...defaultCommandFlags,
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

it.layer(NodeServices.layer)("ServerConfig", (it) => {
  it.effect("uses default values when env is unset", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome();
      assert.strictEqual(config.port, DEFAULT_PORT);
      assert.strictEqual(config.mode, "web");
      assert.strictEqual(config.host, undefined);
      assert.strictEqual(config.logLevel, "Info");
      assert.strictEqual(config.traceLevel, "Info");
      assert.strictEqual(config.traceTimingEnabled, true);
    }),
  );

  it.effect("uses HALO_LOG_LEVEL from config", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_LOG_LEVEL", "Debug"]]);
      assert.strictEqual(config.logLevel, "Debug");
    }),
  );

  it.effect("uses HALO_TRACE_MIN_LEVEL from config", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_TRACE_MIN_LEVEL", "None"]]);
      assert.strictEqual(config.traceLevel, "None");
    }),
  );

  it.effect("uses HALO_TRACE_TIMING_ENABLED from config", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_TRACE_TIMING_ENABLED", "false"]]);
      assert.strictEqual(config.traceTimingEnabled, false);
    }),
  );

  it.effect("uses HALO_PORT from config", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_PORT", "9090"]]);
      assert.strictEqual(config.port, 9090);
    }),
  );

  it.effect("uses desktop mode default host", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_MODE", "desktop"]]);
      assert.strictEqual(config.mode, "desktop");
      assert.strictEqual(config.host, "127.0.0.1");
    }),
  );

  it.effect("uses HALO_HOST over desktop default host", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([
        ["HALO_MODE", "desktop"],
        ["HALO_HOST", "0.0.0.0"],
      ]);
      assert.strictEqual(config.host, "0.0.0.0");
    }),
  );

  it.effect("prefers CLI options over env config", () =>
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

      assert.strictEqual(config.mode, "web");
      assert.strictEqual(config.host, "127.0.0.2");
      assert.strictEqual(config.port, 3789);
      assert.strictEqual(config.baseDir, path.resolve(cliBaseDir));
    }),
  );

  it.effect("resolves paths under HALO_HOME", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fs = yield* FileSystem.FileSystem;
      const home = yield* fs.makeTempDirectoryScoped({ prefix: "halo-config-" });
      const config = yield* loadServerConfig([["HALO_HOME", home]]);
      assert.strictEqual(config.baseDir, path.resolve(home));
      assert.strictEqual(config.userdataDir, path.join(config.baseDir, "userdata"));
      assert.strictEqual(config.dbPath, path.join(config.baseDir, "userdata", "db.sqlite"));
    }),
  );

  it.effect("uses default home directory under user homedir", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const config = yield* loadServerConfig();
      assert.strictEqual(config.baseDir, path.join(NodeOS.homedir(), DEFAULT_CONFIG_DIR_NAME));
    }),
  );

  it.effect("expands HALO_HOME with ~ prefix", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const config = yield* loadServerConfig([["HALO_HOME", "~/halo-config-home"]]);
      assert.strictEqual(
        config.baseDir,
        path.resolve(path.join(NodeOS.homedir(), "halo-config-home")),
      );
    }),
  );

  it.effect("trims HALO_HOME before resolving path", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const config = yield* loadServerConfig([["HALO_HOME", "   ~/halo-config-trimmed   "]]);
      assert.strictEqual(
        config.baseDir,
        path.resolve(path.join(NodeOS.homedir(), "halo-config-trimmed")),
      );
    }),
  );

  it.effect("creates server directories under HALO_HOME", () =>
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const config = yield* resolveWithTempHome();
      assert.strictEqual(yield* fs.exists(config.userdataDir), true);
      assert.strictEqual(yield* fs.exists(config.attachmentsDir), true);
      assert.strictEqual(yield* fs.exists(config.logsDir), true);
    }),
  );

  it.effect("resolves server paths under HALO_HOME", () =>
    Effect.gen(function* () {
      const path = yield* Path.Path;
      const fs = yield* FileSystem.FileSystem;
      const homeDir = yield* fs.makeTempDirectoryScoped({ prefix: "halo-paths-" });
      const config = yield* loadServerConfig([["HALO_HOME", homeDir]]);
      assert.strictEqual(config.userdataDir, path.join(homeDir, "userdata"));
      assert.strictEqual(config.dbPath, path.join(homeDir, "userdata", "db.sqlite"));
      assert.strictEqual(config.modelsPath, path.join(homeDir, "userdata", "models.json"));
      assert.strictEqual(config.settingsPath, path.join(homeDir, "userdata", "settings.json"));
    }),
  );

  it.effect("falls back to default mode for invalid HALO_MODE", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_MODE", "invalid"]]);
      assert.strictEqual(config.mode, "web");
    }),
  );

  it.effect("fails with ConfigError for invalid HALO_PORT", () =>
    Effect.gen(function* () {
      const error = yield* resolveWithTempHome([["HALO_PORT", "not-a-port"]]).pipe(Effect.flip);
      assert.instanceOf(error, Config.ConfigError);
    }),
  );

  it.effect("falls back to default trace level for invalid HALO_TRACE_MIN_LEVEL", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_TRACE_MIN_LEVEL", "invalid"]]);
      assert.strictEqual(config.traceLevel, "Info");
    }),
  );

  it.effect("falls back to default trace timing for invalid HALO_TRACE_TIMING_ENABLED", () =>
    Effect.gen(function* () {
      const config = yield* resolveWithTempHome([["HALO_TRACE_TIMING_ENABLED", "not-bool"]]);
      assert.strictEqual(config.traceTimingEnabled, true);
    }),
  );
});
