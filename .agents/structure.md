# Project Structure

Single npm package, ESM-only output (`"type": "module"`), Node `>=22`.

## Directory Layout

```
amqp-extension/
├── src/
│   ├── index.ts              # Public barrel: re-exports consume, errors, exchange, module, publish, queue, types
│   ├── module.ts             # Client class (publish / consume / of)
│   ├── types.ts              # Connection, ConnectionOptions, ClientContext
│   ├── utils.ts              # mergeOptions (smob merger, left priority)
│   ├── consume/
│   │   ├── constants.ts      # ConsumeHandlerAnyKey = '$any'
│   │   ├── types.ts          # ConsumeOptions, ConsumeHandlers, ConsumeContext, ConsumeMessageHandler, Consumer
│   │   └── utils.ts          # handleMessage(): dispatch + ack/nack (internal, not re-exported)
│   ├── errors/
│   │   ├── base.ts           # AmqpExtensionError (extends @ebec/core BaseError)
│   │   ├── topology.ts, client.ts, broker.ts, serialization.ts  # subclasses with static factories
│   │   ├── check.ts          # is*Error guards (matchesInstanceof, also match JSON round-trips)
│   │   ├── constants.ts      # ErrorCode enum, Symbol.for markers per class
│   │   ├── types.ts          # BrokerReply, AmqpReplyError
│   │   └── utils.ts          # toError(): foreign error → error tree (internal, not re-exported)
│   ├── exchange/
│   │   ├── constants.ts      # ExchangeType enum (fanout, direct, topic, headers)
│   │   ├── types.ts          # Exchange, ExchangeOptions
│   │   └── utils.ts          # isDefaultExchange()
│   ├── publish/
│   │   ├── constants.ts      # PUBLISH_TIMEOUT, PUBLISH_CHANNEL_MAX
│   │   ├── limiter.ts        # PublishChannelLimiter: FIFO slots bounding open publish channels
│   │   └── types.ts          # PublishOptions, PublishContext, IPublishChannelLimiter
│   └── queue/
│       ├── types.ts          # QueueOptions (x-* queue arguments), Topology (@internal)
│       └── utils.ts          # QueueArguments map, planTopology() (pure), assertTopology() (internal)
├── test/
│   ├── vitest.config.ts      # include glob, globalSetup, timeouts, coverage thresholds
│   ├── utils/global-setup.ts # Starts rabbitmq:3-management container, provides MQ_CONNECTION_STRING
│   ├── unit/errors.spec.ts   # Broker-free tests: error factories, toError() table
│   ├── unit/module.spec.ts   # Client publish/consume tests against a live broker
│   ├── unit/utils.spec.ts    # Broker-free tests: planTopology table, handleMessage settlement
│   └── data/                 # Git-ignored scratch dir
├── dist/                     # Build output (git-ignored, published)
├── .github/
│   ├── actions/              # Composite install/build actions (cached)
│   └── workflows/            # main.yml (CI), release.yml (release-please + publish)
├── .husky/commit-msg         # commitlint
├── eslint.config.js, commitlint.config.mjs
├── release-please-config.json, .release-please-manifest.json
└── tsconfig.json (noEmit), tsdown.config.ts
```

## Module Responsibilities

| Module            | Purpose                                                                                               |
|-------------------|-------------------------------------------------------------------------------------------------------|
| `src/module.ts`   | `Client`: owns the connection, default publish/consume options and the bound exchange              |
| `src/types.ts`    | `ClientContext` (constructor input), `Connection` (`ReturnType<typeof connect>`)                     |
| `src/utils.ts`    | `mergeOptions`: deep merge where the call-site options win                                          |
| `src/consume/`    | Consume option and handler types, `$any` fallback key, `handleMessage` (dispatch + ack/nack policy) |
| `src/errors/`     | Error tree on `@ebec/core`, `ErrorCode`, internal `toError()`                                      |
| `src/publish/`    | Publish option/context types (`amqplib` `Options.Publish` & `QueueOptions`, plus `timeout`), defaults, `PublishChannelLimiter` |
| `src/queue/`      | `QueueOptions` (flat on consume/publish options) plus topology planning/declaration for every exchange kind |
| `src/exchange/`   | `ExchangeType` enum, `Exchange` shape, default-exchange detection                                  |

## Key Dependencies

| Dependency                 | Role                                                                  |
|----------------------------|-----------------------------------------------------------------------|
| `@ebec/core`               | `BaseError` (code, cause, toJSON) for the error tree                  |
| `amqp-connection-manager`  | Reconnecting connection and channel wrapper (`connect`, `createChannel({ setup })`) |
| `amqplib`                  | Underlying AMQP 0-9-1 client with bundled types; option types (`Options.*`) are re-used directly |
| `smob`                     | `createMerger` for option merging                                     |

## Package Exports

```json
{
    "type": "module",
    "main": "dist/index.mjs",
    "types": "dist/index.d.mts",
    "exports": {
        "./package.json": "./package.json",
        ".": {
            "types": "./dist/index.d.mts",
            "import": "./dist/index.mjs",
            "default": "./dist/index.mjs"
        }
    }
}
```

The `default` condition lets CommonJS load the same ESM bundle with `require()` on Node.js 22.12+. Keep the module graph free of top-level `await` so it can load synchronously.

Everything re-exported from `src/index.ts` is public API. `src/utils.ts` (`mergeOptions`), `src/consume/utils.ts` (`handleMessage`), `src/errors/utils.ts` (`toError`) and `src/queue/utils.ts` (`planTopology`, `assertTopology`) are **not** re-exported and stay internal. `Topology` lives in `src/queue/types.ts` but is `@internal`, so it is stripped from `dist/index.d.mts`.
