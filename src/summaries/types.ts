import type { Run } from '@chamvi/app';

export type Summary = {
    runId: string;
    status: Run['status'];
    /** Set once the run completed. */
    summary?: string;
};
