import { build } from 'vite';
import { mkdir, writeFile, readFile, unlink } from 'node:fs/promises';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// GLTFExporter only needs FileReader for binary buffer blobs; no textures are rasterized.
globalThis.FileReader=class {
 result=null;
 async readAsArrayBuffer(blob){this.result=await blob.arrayBuffer();this.onloadend?.();}
};
await build({configFile:false,logLevel:'warn',build:{ssr:'src/ui/BladeModel.tsx',outDir:'design/.model-export',emptyOutDir:false,rollupOptions:{output:{entryFileNames:'model.mjs'}}}});
const {createBladeModel,createComponentModel,disposeModel}=await import(pathToFileURL(resolve('design/.model-export/model.mjs')).href);
const spec=JSON.parse(await readFile('design/power-system-v1/catalogue.json','utf8'));
await mkdir('public/models/components',{recursive:true});
const exporter=new GLTFExporter(),manifest=[];
for(const f of spec.families){
 const recipe=Object.fromEntries(spec.slots.map(slot=>[slot,{definitionId:`${f.id}-${slot}`,statLevels:{}}]));
 const group=createBladeModel(recipe);group.updateMatrixWorld(true);
 const data=await exporter.parseAsync(group,{binary:true,onlyVisible:true});
 await writeFile(`public/models/${f.id}.glb`,new Uint8Array(data));disposeModel(group);
 for(const slot of spec.slots){const id=`${f.id}-${slot}`,part=createComponentModel(id,slot);part.updateMatrixWorld(true);const glb=await exporter.parseAsync(part,{binary:true});await writeFile(`public/models/components/${id}.glb`,new Uint8Array(glb));disposeModel(part);}
 manifest.push({family:f.id,assembly:`${f.id}.glb`,components:spec.slots.map(s=>`components/${f.id}-${s}.glb`),units:'metres',source:'src/ui/BladeModel.tsx',reference:'docs/art/proportion-study-v2.png'});
}
await writeFile('public/models/manifest.json',JSON.stringify(manifest,null,2)+'\n');
await unlink('design/.model-export/model.mjs');
globalThis.console.log('Exported 8 assembled models and 40 modular GLBs from the same geometry used in the game.');
