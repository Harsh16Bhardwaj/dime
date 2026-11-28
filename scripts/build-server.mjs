/* global console */
import {build} from 'esbuild';
await build({entryPoints:['server/index.ts'],bundle:true,platform:'node',target:'node22',format:'esm',packages:'external',outfile:'.server-build/server.mjs',sourcemap:false});
console.log('Server bundle ready');
