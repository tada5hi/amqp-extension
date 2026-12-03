import { ClientError } from '../errors';
import type { IPublishChannelLimiter } from './types';

/**
 * Bounds how many publish channels are open at once: a slot is handed to the
 * next waiting publish in order (FIFO) when it is released.
 */
export class PublishChannelLimiter implements IPublishChannelLimiter {
    protected active = 0;

    protected waiting : (() => void)[] = [];

    constructor(protected readonly limit: number) {
        if (!Number.isSafeInteger(limit) || limit < 1) {
            throw new RangeError(`The publish channel max must be a positive integer, got ${limit}.`);
        }
    }

    tryAcquire() : (() => void) | undefined {
        if (this.active >= this.limit) {
            return undefined;
        }

        this.active++;

        return this.createRelease();
    }

    acquire(timeout: number) : Promise<() => void> {
        return new Promise((resolve, reject) => {
            const release = this.tryAcquire();

            if (release) {
                resolve(release);

                return;
            }

            let timer : ReturnType<typeof setTimeout> | undefined;
            const waiter = () => {
                clearTimeout(timer);
                // the releasing publish handed its slot over, active stays
                resolve(this.createRelease());
            };

            this.waiting.push(waiter);

            if (timeout > 0) {
                timer = setTimeout(() => {
                    this.waiting.splice(this.waiting.indexOf(waiter), 1);
                    reject(ClientError.timeout());
                }, timeout);
            }
        });
    }

    protected createRelease() : () => void {
        let released = false;

        return () => {
            if (released) {
                return;
            }

            released = true;
            this.release();
        };
    }

    protected release() {
        const next = this.waiting.shift();

        if (next) {
            // hand the slot over, active stays
            next();
        } else {
            this.active--;
        }
    }
}
