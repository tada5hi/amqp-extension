/*
 * Copyright (c) 2022.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

import type { Options } from 'amqplib';
import type { QueueOptions } from '../queue';

/**
 * The AMQP properties of a published message (type, messageId, headers, persistent, …).
 */
type PublishProperties = Options.Publish;

/**
 * The properties a message is re-published with for a retry.
 */
export type RepublishOptions = PublishProperties;

export type PublishOptions = PublishProperties & QueueOptions & {
    /**
     * Reject with ClientError (PUBLISH_TIMEOUT) when the message is not
     * confirmed by the broker within this many milliseconds, e.g. while the
     * broker is unreachable and the connection manager is reconnecting, or
     * while every publish channel is in use. 0 waits without limit.
     *
     * Default: 30_000 (PUBLISH_TIMEOUT)
     */
    timeout?: number
};
export type PublishContext = {
    to: string,
    data: any,
    options?: PublishOptions,
};

/**
 * Bounds how many publish channels are open at once.
 */
export interface IPublishChannelLimiter {
    /**
     * Take a slot if one is free right now and return its release function, else undefined.
     */
    tryAcquire(): (() => void) | undefined;

    /**
     * Resolve with a release function once a slot is free.
     * Reject with ClientError (PUBLISH_TIMEOUT) when none is free within `timeout` ms (0: wait without limit).
     */
    acquire(timeout: number): Promise<() => void>;
}
