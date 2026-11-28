import {mkdir,copyFile} from 'node:fs/promises';
await mkdir('public/docs/assets',{recursive:true});
for(const name of ['swagger-ui.css','swagger-ui-bundle.js'])await copyFile('node_modules/swagger-ui-dist/'+name,'public/docs/assets/'+name);
