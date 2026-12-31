import { ForceLoggedInMiddleware, usePrincipal } from '@chamvi/app';
import {
    DContext,
    DController,
    DGet,
    DPath,
} from '@routup/decorators';
import type { IAppEvent } from 'routup';
import type { SummaryService } from './service.ts';
import type { Summary } from './types.ts';

/** Reads the request and calls one service method. */
@DController('/summaries')
export class SummaryController {
    protected service: SummaryService;

    constructor(ctx: { service: SummaryService }) {
        this.service = ctx.service;
    }

    // 401 without a token; the service answers 403 and 404
    @DGet('/:runId', [ForceLoggedInMiddleware])
    async getOne(@DPath('runId') runId: string, @DContext() event: IAppEvent): Promise<Summary> {
        return this.service.getOne(await usePrincipal(event), runId);
    }
}
