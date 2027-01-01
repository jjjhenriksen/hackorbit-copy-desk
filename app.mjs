import {editions,examples,original,reports,lineage,pathsFrom,snapshot,signed,audit,validateClaim} from './evidence.mjs';

const $ = id => document.getElementById(id);
const offline = location.protocol === 'file:';
const number = n => n.toLocaleString('en-US',{maximumFractionDigits:2});
const el = (tag,text,className) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent=text;
  if (className) node.className=className;
  return node;
};
let edition=editions[0].at, claim=examples[0].claim, selected=reports[0], request=0, compared=0, provenance='Preset · no model call';
$('headline').value = original;
function setNotice(message=''){
  $('notice').textContent=message;
  $('notice').hidden=!message;
}
const minutes = time => time.split(':').map(Number).reduce((hours, mins) => hours*60 + mins);
const firstMinute = minutes(editions[0].at);
const span = minutes(editions.at(-1).at) - firstMinute;
const panel=$('evidence');
let popupTrigger=null;
function closeEvidence(restoreFocus=false){
  if(!popupTrigger)return;
  const previous=popupTrigger;
  popupTrigger=null;
  previous.setAttribute('aria-expanded','false');
  panel.hidden=true;
  if(restoreFocus)previous.focus();
}
function openEvidence(button){
  popupTrigger=button;
  button.setAttribute('aria-expanded','true');
  panel.style.setProperty('--offset',button.style.getPropertyValue('--offset'));
  panel.hidden=false;
  panel.scrollTop=0;
  $('edition-source').focus({preventScroll:true});
}
$('close-evidence').addEventListener('click',()=>closeEvidence(true));
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&popupTrigger){
    event.preventDefault();
    closeEvidence(true);
  }
});
document.addEventListener('click',event=>{
  if(popupTrigger&&!$('timeline-wrap').contains(event.target))closeEvidence();
});
for(const {at,label} of editions){
  const b=el('button');b.type='button';
  const stamp=el('time',at);stamp.dateTime=at;
  const dot=el('span',null,'timeline-dot');dot.setAttribute('aria-hidden','true');
  b.append(stamp,dot,el('span',label,'timeline-label'));
  b.style.setProperty('--offset', (12 + 76*(minutes(at)-firstMinute)/span)+'%');
  b.setAttribute('aria-controls','evidence');
  b.setAttribute('aria-expanded','false');
  b.addEventListener('click',()=>{
    if(popupTrigger===b){closeEvidence();return;}
    closeEvidence();
    if(edition!==at)$('comparison').open=false;
    edition=at;
    render();
    openEvidence(b);
  });
  b.dataset.edition=at;$('editions').append(b);
}
for(const [i,item] of examples.entries()) {
  const o=el('option',item.title);o.value=i;$('samples').append(o);
}
const custom=el('option','Custom headline');custom.value='custom';custom.disabled=true;$('samples').append(custom);
const paths=reports.flatMap(id=>pathsFrom(id));
const distinct=new Set(paths.map(path=>path.at(-1))).size;
const editionNotes = {
  '08:50': { source:'08:50 · First draft', note:reports.length+' reports trace back to '+(distinct===1?'one':distinct)+' pilot'+(distinct===1?'':'s')+'. West’s meter log is still missing.' },
  '08:56': { source:'08:56 · West’s first meter log', note:'West’s first readings are in. The two mills used 16,000 L in the second period.' },
  '08:59': { source:'08:59 · West’s corrected meter log', note:'West revised its second reading from 10,000 to 13,000 L.' },
};
function renderTrail(){
  const paths=pathsFrom(selected).map(path=>path.map(id=>lineage[id].name).join(' → '));
  $('path').textContent=paths.join(' · ');
  for(const b of $('reports').children) b.setAttribute('aria-pressed',String(b.dataset.report===selected));
}
for(const id of reports){
  const b=el('button',lineage[id].name,'report');b.type='button';b.dataset.report=id;
  b.append(el('span',lineage[id].excerpt));
  b.addEventListener('click',()=>{selected=id;renderTrail();});
  $('reports').append(b);
}
renderTrail();
function renderLedger(data){
  const {seen,superseded}=snapshot(edition);
  $('ledger').replaceChildren();
  for(const r of seen){
    const used=data?.auditFigure.sources.includes(r.id);
    const old=superseded.has(r.id);
    const details=el('details',null,'record'+(old?' old':r.replaces?' current-correction':''));
    const summary=el('summary');
    summary.append(el('b',r.name),el('span',old?'Superseded':used?'Used in calculation':r.replaces?'Current correction':'Available','badge'));
    details.append(summary,el('p',`P1: ${number(r.p1)} ${r.unit} · P2: ${number(r.p2)} ${r.unit} · available ${r.at}.`));
    if(old) details.append(el('p','Still online, with more citations. The newer West log replaces this record.'));
    if(r.replaces) details.append(el('p','West revised its P2 reading from 10,000 to 13,000 L. P1 did not change.'));
    $('ledger').append(details);
  }
  if(!seen.some(r=>r.id.startsWith('west'))) $('ledger').append(el('p','West log not yet available.','record'));
}
function render(){
  for(const b of $('editions').children) b.setAttribute('aria-pressed',String(b.dataset.edition===edition));
  $('mode').textContent=provenance;
  const entry=editionNotes[edition];
  $('edition-source').textContent=entry.source;
  $('edition-note').textContent=entry.note;
  $('first-draft-reports').hidden=edition!==editions[0].at;
  const result=$('result');result.replaceChildren();$('metrics').replaceChildren();$('calculation').replaceChildren();
  if(!claim) {
    result.append(el('div','Check the working draft to see a verdict.','verdict-head'));
    renderLedger(null);return;
  }
  const out=audit(edition,claim);
  const statusText={supported:'Supported',contradicted:'Not supported as written',unverified:'Not enough evidence',clarify:'Clarify the headline'};
  const head=el('div',null,'verdict-head '+out.status);
  const originalClaim = claim.scope==='company' && claim.metric==='total' &&
    claim.period==='pilot' && claim.percent===out.figures.eastIntensity.delta;
  const finding=out.status==='unverified'
    ? out.missing==='West meter readings for both periods.' && claim.scope==='company'
      ? 'Company-wide water use is still unknown.'
      : claim.period==='other' ? 'The records do not cover the period in this headline.'
      : claim.metric==='intensity' ? 'Water use per metre cannot be verified.'
      : 'Total water use cannot be verified.'
    : out.status==='clarify' ? 'Enter one claim about water use.' : out.recommendation;
  const explanation=out.status==='clarify' ? 'Name the mill or company and give an exact percentage change.'
    : out.status==='unverified' ? (originalClaim
      ? 'West’s readings are missing. At East alone, water use per metre fell 40%, but total use rose 20%.'
      : 'Still needed: '+out.missing)
    : out.status==='contradicted' ? (originalClaim
      ? 'The 40% figure comes from water used per metre of cloth at East mill, not total water across both mills.'
      : `The draft says ${signed(claim.percent)}; the records show ${signed(out.auditFigure.delta)}.`)
    : '';
  if(out.status==='contradicted'){
    head.append(el('h2',statusText[out.status],'status-label'),el('p',finding,'finding'));
  } else {
    head.append(el('h2',finding,'finding'),el('span',statusText[out.status],'status-label'));
  }
  if(explanation)head.append(el('p',explanation,'verdict-reason'));
  result.append(head);
  const scopes={company:'both mills',east:'East mill',west:'West mill',unknown:'unclear scope'};
  const metrics={total:'total water',intensity:'water per metre',unknown:'unclear metric'};
  const period={pilot:'two pilot periods',other:'outside pilot periods',unknown:'unclear period'};
  $('calculation').append(el('p',`Evaluated: ${scopes[claim.scope]} · ${metrics[claim.metric]} · ${period[claim.period]}${claim.percent===null?'':' · '+signed(claim.percent)}`,'meta'));
  const fig=el('div',null,'figure'), values=el('div',null,'figure-values'), f=out.auditFigure;
  fig.append(el('p',out.figureLabel,'caption'));
  values.append(el('strong',signed(f.delta),'number'),
    el('span',`(${number(f.p2)} − ${number(f.p1)}) ÷ ${number(f.p1)} × 100`,'arithmetic'),
    el('span',`${number(f.p1)} → ${number(f.p2)} ${f.unit}`));
  fig.append(values);
  if(f.work) fig.append(el('p',f.work.join(' · '),'work'));
  $('calculation').append(fig);
  for(const [label,f] of [['East water / metre',out.figures.eastIntensity],['East total',out.figures.eastTotal],['Both mills total',out.figures.companyTotal]]){
    const item=el('span',label+' ');item.append(el('b',f?signed(f.delta):'unknown'));$('metrics').append(item);
  }
  renderLedger(out);
}
function invalidate(){
  request++;compared++;$('audit-button').disabled=false;$('compare').disabled=false;
  $('baseline').textContent='';setNotice();
}
$('samples').addEventListener('change',()=>{
  invalidate();
  const entry=examples[Number($('samples').value)];
  if(!entry)return;
  $('headline').value=entry.text;claim=entry.claim;provenance='Preset · no model call';render();
});
$('headline').addEventListener('input',()=>{
  invalidate();claim=null;provenance='Unchecked draft';$('samples').value='custom';render();
});
async function query(path,headline){
  const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({headline})});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error);
  return data;
}
$('headline-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const text=$('headline').value.trim();
  if(!text)return;
  const fixed=examples.findIndex(x=>x.text===text);
  if (offline && fixed!==-1) {
    $('samples').value=String(fixed);$('samples').dispatchEvent(new Event('change'));return;
  }
  if(offline){setNotice('Live AI needs the local server. Choose a preset for this offline preview.');return;}
  const token=++request;$('audit-button').disabled=true;setNotice();
  claim=null;provenance='Local model interpreting…';render();
  try {
    const {model,result}=await query('/api/interpret',text);
    if(token!==request)return;
    claim=validateClaim(result);provenance='Local AI · '+model;render();
  } catch(err) {
    if(token!==request)return;
    provenance='No AI result';render();setNotice(err.message);
  } finally { if(token===request)$('audit-button').disabled=false; }
});
$('compare').addEventListener('click',async()=>{
  const text=$('headline').value.trim();
  if(!text || offline){$('baseline').textContent=offline?'Run the local server for a live comparison.':'Enter a headline first.';return;}
  const token=++compared;$('compare').disabled=true;$('baseline').textContent='Asking local AI…';
  try {
    const {model,result}=await query('/api/compare',text);
    if(token===compared)$('baseline').textContent=`${model} says “${result.verdict}”: ${result.reason}`;
  } catch(err) {if(token===compared)$('baseline').textContent=err.message;}
  finally {if(token===compared)$('compare').disabled=false;}
});
if(offline){
  $('headline').readOnly=true;
  $('audit-button').hidden=true;
  $('comparison').hidden=true;
}
render();
