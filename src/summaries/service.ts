import { NotFoundError, Permission, assertGranted } from '@chamvi/app';
import type { IEngine, Principal } from '@chamvi/app';
import { example } from '../agents/example.ts';
import type { Summary } from './types.ts';

/** The permission checks and the lookups live here, never in the controller. */
export class SummaryService {
    protected engine: IEngine;

    constructor(ctx: { engine: IEngine }) {
        this.engine = ctx.engine;
    }

    /** The example agent's answer of one run; a NotFoundError for any other run. */
    async getOne(principal: Principal, runId: string): Promise<Summary> {
        // before the lookup: a refused caller does not learn which runs exist
        await assertGranted(principal, this.engine.clock, Permission.RUN_READ, { agent: example.name });

        const run = await this.engine.runService.findOne(runId);
        if (run?.agent !== example.name) {
            throw new NotFoundError(`The summary "${runId}" does not exist.`);
        }

        return {
            runId: run.id,
            status: run.status,
            ...(typeof run.output === 'string' ? { summary: run.output } : {}),
        };
    }
}
