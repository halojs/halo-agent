import * as NodeRuntime from "@effect/platform-node/NodeRuntime";
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Effect from "effect/Effect";
import { Command } from "effect/unstable/cli";
import packageJson from "../package.json" with { type: "json" };
import { startServerCommandFlags, runServerCommand, startCommand } from "./server/command.ts";

export const cli = Command.make("halo", startServerCommandFlags).pipe(
  Command.withDescription("Run the Halo server."),
  Command.withHandler((flags) => runServerCommand(flags)),
  Command.withSubcommands([startCommand]),
);

if (import.meta.main) {
  Command.run(cli, { version: packageJson.version }).pipe(
    Effect.scoped,
    Effect.provide(NodeServices.layer),
    NodeRuntime.runMain,
  );
}
