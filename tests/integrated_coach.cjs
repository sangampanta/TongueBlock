// © 2026 Sangam Panta · CC BY-NC-ND 4.0
const fs=require('node:fs'), path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'Webpage/index.html'),'utf8');
const course=JSON.parse(require('node:zlib').gunzipSync(Buffer.from(html.match(/var embedded = "([^"]+)";/)[1],'base64')));
const script=fs.readFileSync(path.join(root,'Webpage/src/js/05_coach.js'),'utf8');
assert(html.includes(script));
let count=0,total=0,held=0,lessons=0,stages=0;
assert.equal(new Set(course.languages.map(l=>l.from+'-'+l.to)).size,30);
for(const l of course.languages){
 assert.equal(l.id,l.from+'-'+l.to);
 const ctx={targetLang:()=>l.to,sourceLang:()=>l.from,courseMeta:()=>l,state:{lang:l.id}};
 vm.runInNewContext(script,ctx);
 const seen=new Set(),files=new Set();
 held+=l.heldStages||0;
 for(const level of l.levels)for(const d of level.days){
  let prev={};
  if(d.prompts.length){lessons++;files.add(d.source)}
  for(const p of d.prompts){
   assert(!seen.has(p.id));seen.add(p.id);total++;
   if(l.routes){
    const args=[p.ans,p.en,prev.ans,prev.en,p.id];
    const raw=ctx.coachTriggerInsight(...args);
    if(l.routes[p.id])assert.equal(raw?.key,l.routes[p.id]);
    if(raw){
      const local=ctx.getSpecificGrammarInsight(...args);
      assert(local?.grammar && local.child && local.text,l.id+' '+p.id);
      assert.deepEqual([...new Set(local.parts.map(x=>x.lang))].sort(),[l.from,l.to].sort());
      count++;
    }
   }
   prev=p;
  }
 }
 stages+=files.size;
 for(const id of Object.keys(l.routes||{}))assert(seen.has(id),id);
}
assert.deepEqual([total,held,lessons,stages],[131156,20,6270,1735]);
console.log({total,held,lessons,stages,count});
