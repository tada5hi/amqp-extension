# Testing

## Setup

- **Runner**: Vitest 5 (v8 coverage)
- **Test location**: `test/unit/**/*.{test,spec}.{js,ts}`. Files outside this glob are **not** picked up
- **Config**: `test/vitest.config.ts`. The npm scripts pass `--config` explicitly
- **Prerequisite**: a running Docker daemon. `test/utils/global-setup.ts` starts `rabbitmq:3-management` through `testcontainers`

## Running Tests

```bash
npm run test                                                              # all tests once
npm run test:coverage                                                     # with coverage
npx vitest --config test/vitest.config.ts --run test/unit/utils.spec.ts   # single file (broker-free, but globalSetup still starts the container)
```

## Test Layers

### Broker-free tests (`test/unit/utils.spec.ts`)

The pure decisions are tested directly, without a broker:
- `planTopology`: a table of exchange kind × publish/consume × options → `Topology`, plus every validation error.
- `handleMessage`: handler/`$any` dispatch and the ack/nack/requeue/`noAck` table, using a two-method `{ ack, nack }` fake that records calls (no `vi.fn`). Also: no rejection when `ack` throws on a closed channel, and the `onError` table (handler error, missing handler, `noAck`, `onError` itself throwing).

`handleMessage` with `retry` gets a fake `HandleMessageContext` (a recording `republish`, an in-flight `Map`), so the retry table and the redelivery guard (skip, ordered hold, crashed redelivery, no `messageId`) are broker-free too. `test/unit/retry.spec.ts` covers the `x-attempt` parsing (absent/junk → 1), the backoff and `retryMessage`.

Add new decision logic here, as pure functions, rather than as more broker tests.

`test/unit/errors.spec.ts` is also broker-free. It covers the error factories and the `toError` mapping.

### Broker tests (`test/unit/module.spec.ts`)

No mocks or fakes, except one fake channel whose `close()` never settles (a connection drop between close and close-ok cannot be timed against a real broker) and a fake connection that records open channels and publish options (the `publishChannelMax` bound, a `publishChannelLimiter` shared by two clients, a `close()` while a publish waits for a slot, invalid `publishChannelMax` values, and the default `timeout`). Tests run the real `Client` against a live broker. They cover delivery end to end (incl. fanout with an empty key, a quorum queue, and a durable named topic queue that keeps messages while no consumer runs and splits them between consumers), the `{}`-options regression, broker rejections (406 declaration, incl. another `queueType`, 403 exclusive consume; the connection must survive both), a connection drop during setup (call completes after reconnect), connection recycling on a runtime channel error, the publish `timeout` during an outage, 2500 concurrent publishes (beyond `channel_max`), consumer `cancel()` (in-flight handler, reconnect, twice, after `close()`, `await using`), `onError` option merging, calls after `close()`, eager validation errors and `close()`. For outage scenarios inject a connection with a short retry delay: `new Client({ connection: connect(url, { reconnectTimeInSeconds: 0.1 }) })`:

- `globalSetup` (`test/utils/global-setup.ts`) starts the container with user `root` / password `start123` and exposed port 5672. It hands the AMQP URL to the tests with `project.provide('MQ_CONNECTION_STRING', ...)` and returns a teardown function that stops the container. The `ProvidedContext` augmentation for this key also lives in that file.
- Specs read the URL with `inject('MQ_CONNECTION_STRING')` from `vitest`, create a `Client` in `beforeAll`, and close `client.connection` in `afterAll`.
- Timeouts are raised in the config: `testTimeout` 30s, `hookTimeout` 120s (container start).

## Code Coverage

Thresholds in `test/vitest.config.ts` are 80% for branches, functions, lines and statements, measured over `src/**`. The suite meets them (~96% lines, ~93% branches). CI runs `npm run test` only.

## CI Pipeline

GitHub Actions (`.github/workflows/main.yml`, Node 24): install → build → lint and test in parallel. The composite actions in `.github/actions/` handle install/build caching. GitHub-hosted Ubuntu runners provide Docker for testcontainers.

## Writing New Tests

1. Put specs in `test/unit/` as `*.spec.ts`. Import from `vitest` explicitly (no globals) and from `../../src`.
2. Use a fresh queue or routing key name per test, because the broker is shared across the whole run.
3. Await `consume()` before publishing so the binding exists. **Await `publish()`** too: a publish still in flight when `afterAll` closes the connection rejects with `Channel closed` as an unhandled error.
4. Wait for delivery with `Promise.withResolvers()` resolved inside the handler, not with fixed sleeps.
5. To test against a named exchange, use `client.of({ type, name })`.
6. Run `npm run test` to verify.
