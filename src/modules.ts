import type { AppOptions } from '@chamvi/app';
import { uiModule } from '@chamvi/ui/module';
import { summariesModule } from './summaries/module.ts';

// Install each feature package before enabling its import and module below.
// import { githubModule } from '@chamvi/github/module';
// import { sandboxModule } from '@chamvi/sandbox/module';
// import { openclawModule } from '@chamvi/channel-openclaw/module';
// import { consoleChannelModule } from '@chamvi/app';
// import { knowledgeModule } from '@chamvi/knowledge/module';
// import { vectorStoreModule } from '@chamvi/store-db-vector';

// githubModule() reads GITHUB_APP_ID, GITHUB_APP_PRIVATE_KEY and GITHUB_WEBHOOK_SECRET (see .env.example) when
// called; use injectGithubContext(ctx).readTools() in an agent's tools factory.
// const github = githubModule();

export const modules: NonNullable<AppOptions['modules']> = [
    uiModule(),
    // The app's own route: a controller over a service. Remove it with src/summaries.
    summariesModule(),
    // Signed deliveries at /channels/github and outbound comments/approval links.
    // github,
    // Also install @chamvi/sandbox-k8s and set SANDBOX_NAMESPACE.
    // sandboxModule({ provider: 'kubernetes' }),
    // Outbound OpenClaw messages; set OPENCLAW_* and PUBLIC_URL.
    // openclawModule(),
    // Outbound console messages for tools using ctx.channels.findOneOrFail('console').
    // consoleChannelModule(),
    // Knowledge collections, kept in PostgreSQL: DATABASE_URL needs pgvector 0.8 or later (for example
    // pgvector/pgvector:pg18). Without vectorStoreModule() they live in memory and are gone after a restart.
    // vectorStoreModule(),
    // knowledgeModule(),
];
