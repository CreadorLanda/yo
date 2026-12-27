#!/usr/bin/env node
// `npm create zwo canvas` is `npx zwo new canvas`.
process.argv.splice(2, 0, 'new');
await import('zwo');
