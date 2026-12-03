import type { AmqpConnectionManagerOptions, connect } from 'amqp-connection-manager';
import type { Options } from 'amqplib';
import type { ConsumeOptions } from './consume';
import type { Exchange } from './exchange';
import type { PublishOptions } from './publish';

export type Connection = ReturnType<typeof connect>;
export type ConnectionOptions = Options.Connect | string;

export type ClientContext = {
    connection?: Connection,
    connectionOptions?: ConnectionOptions,
    /**
     * Passed to amqp-connection-manager's connect(), e.g. reconnectTimeInSeconds.
     * Ignored when a connection is given.
     */
    connectionManagerOptions?: AmqpConnectionManagerOptions,
    exchange?: Exchange,
    publishOptions?: PublishOptions,
    consumeOptions?: ConsumeOptions,
    /**
     * How many publish channels (one per message) the client and its of() siblings open at once;
     * further publishes wait for a free one, within their timeout. Keep it below the broker's
     * channel_max (2047 per connection by default), which also counts the consume channels.
     *
     * Default: 128 (PUBLISH_CHANNEL_LIMIT)
     */
    maxPublishChannels?: number,
    /**
     * Bounds the publish channels instead of a new Limiter of maxPublishChannels,
     * e.g. to share one limit between Clients on the same connection.
     * of() passes its own, so siblings share it.
     */
    publishChannelLimiter?: ILimiter,
};

/**
 * Bounds how many operations run at once.
 */
export interface ILimiter {
    /**
     * Resolve with a release function once a slot is free.
     * Reject with ClientError (PUBLISH_TIMEOUT) when none is free within `timeout` ms (0: wait without limit).
     */
    acquire(timeout: number): Promise<() => void>;
}
