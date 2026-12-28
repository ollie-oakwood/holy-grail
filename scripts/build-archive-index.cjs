/* Run from repository root after changing posts: node scripts/build-archive-index.cjs.
   Optional: changed HTML is detected by the browser and parsed directly until rebuilt. */
const fs=require('node:fs'),crypto=require('node:crypto');
const {summarize,forumTopicEntries}=require('../archive-meta.js');
const entries={};
for(const dir of ['topics','forums']){
 for(const filename of fs.readdirSync(dir).filter(x=>x.endsWith('.html')).sort()){
  const path=dir+'/'+filename,bytes=fs.readFileSync(path),html=bytes.toString('utf8');
  const sha=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  entries[path]={sha,value:dir==='topics'?summarize(html):forumTopicEntries(html)};
 }
}
fs.writeFileSync('archive-index.json',JSON.stringify({version:1,entries})+'\n');
console.log(Object.keys(entries).length,'entries;',fs.statSync('archive-index.json').size,'bytes');
