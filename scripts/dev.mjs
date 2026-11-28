/* global process */
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
if(!existsSync('.env.server'))throw Error('Configure DATABASE_URL in .env.server first.');
const processes=[];
function run(args){const child=spawn(process.execPath,args,{stdio:'inherit',windowsHide:true});processes.push(child);child.on('exit',code=>{if(code)stop(code);});return child;}
function stop(code=0){for(const p of processes)p.kill();process.exitCode=code;}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
// Vite proxies API and WebSocket traffic to the private account server.
run(['--env-file=.env.server','--import=tsx','server/index.ts']);
run(['node_modules/vite/bin/vite.js','--host','0.0.0.0','--port','5183','--strictPort',...(process.argv.includes('--open')?['--open']:[])]);
