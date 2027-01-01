import {test} from 'node:test';
import assert from 'node:assert/strict';
import {audit,examples,pathsFrom,reports,snapshot,validateClaim} from './evidence.mjs';
import {createServer} from './server.mjs';

test('first edition separates East efficiency and volume without claiming company scope',()=>{
  const r=audit('08:50',examples[0].claim);
  assert.equal(r.status,'unverified');
  assert.match(r.missing,/West meter/);
  assert.equal(r.figures.companyTotal,undefined);
  assert.equal(r.figures.eastIntensity.delta,-40);
  assert.equal(r.figures.eastTotal.delta,20);
  assert.equal(audit('08:50',examples[1].claim).status,'supported');
  assert.equal(audit('08:50',examples[2].claim).status,'supported');
});
test('West late log makes a company-wide volume comparison possible',()=>{
  const r=audit('08:56',examples[0].claim);
  assert.equal(r.status,'contradicted');
  assert.deepEqual([r.auditFigure.p1,r.auditFigure.p2,r.auditFigure.delta],[20000,16000,-20]);
  assert.deepEqual(r.auditFigure.sources,['east-water','west-water-v1']);
});
test('correction supersedes West v1 without rewriting earlier editions',()=>{
  const r=audit('08:59',examples[0].claim);
  assert.deepEqual([r.auditFigure.p1,r.auditFigure.p2,r.auditFigure.delta],[20000,19000,-5]);
  assert.deepEqual(r.auditFigure.sources,['east-water','west-water-v2']);
  assert(snapshot('08:59').superseded.has('west-water-v1'));
  assert(!snapshot('08:56').superseded.has('west-water-v1'));
  assert.equal(audit('08:59',{...examples[0].claim,percent:-5}).status,'supported');
});
test('a total is not an intensity and a pilot is not an annual comparison',()=>{
  assert.equal(audit('08:59',examples[3].claim).missing,'West cloth output for both periods.');
  assert.equal(audit('08:59',examples[3].claim).status,'unverified');
  assert.equal(audit('08:59',{...examples[1].claim,period:'other'}).status,'unverified');
  assert.equal(audit('08:59',{...examples[1].claim,percent:null}).status,'clarify');
});
test('five publications reduce to one distinct root',()=>{
  assert.equal(reports.length,5);
  assert.deepEqual([...new Set(reports.flatMap(id=>pathsFrom(id).map(path=>path.at(-1))))],['pilot']);
  assert.deepEqual(pathsFrom('newsletter'),[['newsletter','news-1','press','pilot']]);
});
test('invalid model values and nonexistent editions fail closed',()=>{
  assert.throws(()=>validateClaim({...examples[0].claim,percent:'-40'}));
  assert.throws(()=>validateClaim({...examples[0].claim,metric:'water'}));
  assert.throws(()=>audit('08:52',examples[0].claim));
});
test('server serves the editor and validates input without invoking AI',async t=>{
  const server=createServer().listen(0,'127.0.0.1');
  t.after(()=>server.close());
  await new Promise(resolve=>server.once('listening',resolve));
  const base='http://127.0.0.1:'+server.address().port;
  assert.match(await (await fetch(base)).text(),/<h1>Five sources, one claim/);
  const r=await fetch(base+'/api/interpret',{method:'POST',headers:{'content-type':'application/json'},body:'{"headline":""}'});
  assert.equal(r.status,400);
  assert.equal((await fetch(base+'/package.json')).status,404);
});
