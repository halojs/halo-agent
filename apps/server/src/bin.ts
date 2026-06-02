import * as Command from "@effect/cli/Command";
import { NodeContext, NodeRuntime } from "@effect/platform-node";
import * as Effect from "effect/Effect";
import packageJson from "../package.json" with { type: "json" };
import { startServerCommandOptions, runServerCommand, startCommand } from "./server/command.ts";

const command = Command.make("halo", startServerCommandOptions).pipe(
  Command.withDescription("Run the Halo server."),
  Command.withHandler((options) => runServerCommand(options)),
  Command.withSubcommands([startCommand]),
);

const cli = Command.run(command, {
  name: "halo",
  version: packageJson.version,
});

if (import.meta.main) {
  cli(process.argv).pipe(Effect.scoped, Effect.provide(NodeContext.layer), NodeRuntime.runMain);
}
