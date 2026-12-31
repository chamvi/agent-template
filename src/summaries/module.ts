import { AppToken } from '@chamvi/app';
import type { IModule } from '@chamvi/app';
import { SummaryController } from './controller.ts';
import { SummaryService } from './service.ts';

/** Serves GET /summaries/:runId next to chamvi's own routes. */
export function summariesModule(): IModule {
    return {
        name: 'summaries',
        async setup(container) {
            // runs once every module is set up, for a start and `chamvi start --check`
            container.registerMany(AppToken.HTTP_CONTROLLERS, {
                useFactory: (c) => {
                    const service = new SummaryService({ engine: c.resolve(AppToken.ENGINE) });

                    return new SummaryController({ service });
                },
            });
        },
    };
}
