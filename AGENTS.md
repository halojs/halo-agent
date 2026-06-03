# AGENTS.md

## 项目概览

Halo Agent 是一个轻量级的 Web GUI，用于以对话的方式与 Agent AI 协同工作。
本仓库目前处于**非常早期的开发阶段**。欢迎提出有助于提升长期可维护性的大规模改动。

## 任务完成要求

- 在认为任务完成之前，`bun format`、`bun lint` 和 `bun typecheck` 必须全部通过。
- 禁止运行 `bun test`。请始终使用 `bun run test`（运行 Vitest）。

## 核心优先级

1. 性能优先。
2. 可靠性优先。

如果需要权衡取舍，请选择正确性和健壮性，而非短期便利。

## 可维护性

长期可维护性是核心优先级。如果新增功能，请先检查是否存在可以提取到独立模块的共享逻辑。跨多个文件的重复逻辑是不被允许的。不要害怕修改现有代码。不要为了解决问题而只是在本地添加逻辑、走捷径。

## 编码模式

在修改 Effect 相关代码之前，请务必阅读 `.patterns/effect.md` 规范文件和 `repos/effect/` 中的内容。

具体要求如下：

- **优先使用 `Effect.fnUntraced`**：对于仅返回 `Effect.gen` 的函数，应优先改用 `Effect.fnUntraced` 进行定义。
- **服务定义优先使用 Class 语法**：在定义 `Context.Service` 时，推荐使用标准的 `class`（类）语法。
- **禁止使用原生异步及异常处理语法**：不得使用原生的 `async` / `await` 或 `try` / `catch`；请统一使用 Effect 提供的 API（如 `Effect.gen`、`Effect.fnUntraced` 和 `Effect.tryPromise`）。
- **统一时间处理机制**：禁止使用 `Date.now` 或 `new Date`；在业务代码中应使用 `Clock` 服务，在测试环境中则必须使用 `TestClock`。

## 测试

在编写或修改测试之前，请务必阅读 `.patterns/testing.md` 规范文件。

具体要求如下：

- **测试文件路径**：测试文件应存放于 `apps/*/test/` 和 `packages/*/test/` 目录下。
- **Effect 测试规范**：对于返回 Effect 的测试用例，请使用 `it.effect`。
- **纯同步测试规范**：对于纯同步的测试用例，请使用常规的 `it`。
- **禁止同步运行 Effect**：禁止在测试中使用 `Effect.runSync`。
- **断言库使用规范**：禁止使用 Vitest 的 `expect`；请统一改用 `@effect/vitest` 提供的 `assert`。

## 参考代码

本项目将外部仓库 vendoring 到 `repos/` 目录下。

- 在处理相关库时，将这些 vendored 仓库视为只读参考资料
- 优先参考 vendored 源码中的示例、模式和实现方式，而不是依赖模型生成的猜测或 Web 搜索结果
- 除非明确要求，否则不要修改 `repos/` 下的文件
- 不要从 `repos/` 进行 import —— 应用代码仍然应当从正常的包依赖中导入
