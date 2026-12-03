import { createMerger } from 'smob';
import { ClientError } from './errors';
import type { Limiter } from './types';

const mergeOptions = createMerger({
    priority: 'left',
    inPlace: false,
    clone: true,
    array: true,
    arrayDistinct: true,
});

function createLimiter(limit: number) : Limiter {
    let active = 0;
    const waiting : (() => void)[] = [];

    const release = () => {
        const next = waiting.shift();

        if (next) {
            // hand the slot over, active stays
            next();
        } else {
            active--;
        }
    };

    return {
        acquire: (timeout) => new Promise((resolve, reject) => {
            const grant = () => {
                let released = false;

                resolve(() => {
                    if (released) {
                        return;
                    }

                    released = true;
                    release();
                });
            };

            if (active < limit) {
                active++;
                grant();

                return;
            }

            let timer : ReturnType<typeof setTimeout> | undefined;
            const waiter = () => {
                clearTimeout(timer);
                grant();
            };

            waiting.push(waiter);

            if (timeout > 0) {
                timer = setTimeout(() => {
                    waiting.splice(waiting.indexOf(waiter), 1);
                    reject(ClientError.timeout());
                }, timeout);
            }
        }),
    };
}

export {
    createLimiter,
    mergeOptions,
};
