import {readFile,writeFile} from 'node:fs/promises';
const [html,css,core,app]=await Promise.all(
  ['index.html','style.css','evidence.mjs','app.mjs'].map(name=>readFile(new URL(name,import.meta.url),'utf8')));
await writeFile(new URL('Copy-Desk-Offline.html',import.meta.url),
  html.replace('<link rel="stylesheet" href="./style.css">',()=>'<style>\n'+css+'</style>')
      .replace('<script type="module" src="./app.mjs"></script>',()=>'<script type="module">\n'+core.replace(/^export /gm,'')+'\n'+app.replace(/^import .*\n/,'')+'\n</script>'));
