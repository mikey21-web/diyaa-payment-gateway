/**
 * Vercel serverless entry point.
 *
 * Vercel bundles this file together with the Express app, so the API runs
 * as a single function (see ../vercel.json). Local development still uses
 * src/index.ts.
 */
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';

const app = createApp({ config: loadConfig() });

export default app;
