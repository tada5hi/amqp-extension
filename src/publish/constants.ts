/*
 * Copyright (c) 2026.
 * Author Peter Placzek (tada5hi)
 * For the full copyright and license information,
 * view the LICENSE file that was distributed with this source code.
 */

/**
 * The default publish timeout in milliseconds.
 */
export const PUBLISH_TIMEOUT = 30_000;

/**
 * The default number of publish channels a client (and its of() siblings) opens at once.
 * Well below RabbitMQ's default channel_max (2047 per connection), which also counts the consume channels.
 */
export const PUBLISH_CHANNEL_LIMIT = 128;
