export const editions = [
  { at: '08:50', label: 'First draft' },
  { at: '08:56', label: 'Late update' },
  { at: '08:59', label: 'Correction' },
];
export const original = 'Riverloom cut water use by 40% across its factories.';
export const examples = [
  { title: 'Original headline', text: original, claim: {scope:'company', metric:'total', period:'pilot', percent:-40} },
  { title: 'East efficiency', text:'East mill used 40% less water per metre of cloth.', claim:{scope:'east', metric:'intensity', period:'pilot', percent:-40} },
  { title: 'East total', text:'East mill used 20% more water.', claim:{scope:'east', metric:'total', period:'pilot', percent:20} },
  { title: 'Company efficiency', text:'Riverloom used 5% less water per metre across both mills.', claim:{scope:'company', metric:'intensity', period:'pilot', percent:-5} },
];
export const records = [
  {id:'east-water', at:'08:50', name:'East meter log', p1:5000, p2:6000, unit:'L'},
  {id:'east-output', at:'08:50', name:'East production ledger', p1:100, p2:200, unit:'m of cloth'},
  {id:'west-water-v1', at:'08:56', name:'West meter log · original', p1:15000, p2:10000, unit:'L'},
  {id:'west-water-v2', at:'08:59', name:'West meter log · corrected', p1:15000, p2:13000, unit:'L', replaces:'west-water-v1'},
];
export const lineage = {
  'press': {name:'Press release', excerpt:'Riverloom reports a 40% reduction in factory water use following its pilot.', parents:['pilot']},
  'news-1': {name:'News article 1', excerpt:'Riverloom says water use across its mills fell by 40%.', parents:['press']},
  'news-2': {name:'News article 2', excerpt:'A 40% drop in water use puts Riverloom in the spotlight.', parents:['press']},
  'bulletin': {name:'Industry bulletin', excerpt:'Riverloom mills record a reported 40% water-use reduction.', parents:['pilot']},
  'newsletter': {name:'Newsletter', excerpt:'This week’s number: Riverloom says it is using 40% less water at its mills.', parents:['news-1']},
  'pilot': {name:'East mill pilot', parents:[]},
};
export const reports = Object.keys(lineage).filter(id => id !== 'pilot');
export function pathsFrom(id, chain = []) {
  if (chain.includes(id) || !lineage[id]) throw new Error('Invalid source lineage');
  const path = [...chain, id];
  return lineage[id].parents.length ? lineage[id].parents.flatMap(parent => pathsFrom(parent,path)) : [path];
}
const valid = {
  scope: ['company','east','west','unknown'],
  metric: ['total','intensity','unknown'],
  period: ['pilot','other','unknown'],
};
export function validateClaim(value) {
  if (!value || typeof value !== 'object' ||
      !Object.entries(valid).every(([key, options]) => options.includes(value[key])) ||
      !(value.percent === null || Number.isFinite(value.percent))) throw new Error('Model returned an invalid claim.');
  const {scope,metric,period,percent} = value;
  return {scope,metric,period,percent};
}
export function snapshot(at) {
  if (!editions.some(e => e.at === at)) throw new Error('Unknown edition');
  const seen = records.filter(r => r.at <= at);
  const superseded = new Set(seen.map(r => r.replaces).filter(Boolean));
  return {seen, superseded, current:seen.filter(r => !superseded.has(r.id))};
}
function ratio(p1,p2,unit,sources,work) {
  return {p1,p2,unit,sources,work,delta:(p2-p1)/p1*100};
}
const fmt = n => n.toLocaleString('en-US',{maximumFractionDigits:2});
export const signed = n => (n<0?'−':n>0?'+':'')+fmt(Math.abs(n))+'%';
export function audit(at,input) {
  const claim = validateClaim(input);
  const {current} = snapshot(at);
  const east = current.find(r=>r.id==='east-water');
  const output = current.find(r=>r.id==='east-output');
  const west = current.find(r=>r.id.startsWith('west-water-'));
  const eastTotal = ratio(east.p1,east.p2,'L',[east.id]);
  const eastIntensity = ratio(east.p1/output.p1,east.p2/output.p2,'L/m',[east.id,output.id],
    ['5,000 L ÷ 100 m = 50 L/m','6,000 L ÷ 200 m = 30 L/m']);
  const westTotal = west && ratio(west.p1,west.p2,'L',[west.id]);
  const companyTotal = west && ratio(east.p1+west.p1,east.p2+west.p2,'L',[east.id,west.id],
    [`${fmt(east.p1)} + ${fmt(west.p1)} = ${fmt(east.p1+west.p1)} L`,`${fmt(east.p2)} + ${fmt(west.p2)} = ${fmt(east.p2+west.p2)} L`]);
  const table = {east:{total:eastTotal,intensity:eastIntensity},west:{total:westTotal},company:{total:companyTotal}};
  const evidence = table[claim.scope]?.[claim.metric];
  const missing = claim.period === 'other' ? 'Comparable records for the claimed period.' :
    evidence ? '' : claim.metric === 'intensity' && ['company','west'].includes(claim.scope)
      ? (west ? 'West cloth output for both periods.' : 'West meter readings and cloth output for both periods.')
      : ['west','company'].includes(claim.scope) && claim.metric === 'total' ? 'West meter readings for both periods.' : '';
  const incomplete = claim.scope==='unknown' || claim.metric==='unknown' || claim.period==='unknown' || claim.percent===null;
  const status = incomplete ? 'clarify' : claim.period !== 'pilot' || !evidence ? 'unverified' :
    Math.abs(claim.percent-evidence.delta)<0.005 ? 'supported' : 'contradicted';
  const story = (subject, measured, suffix='') => measured.delta===0
    ? `${subject} water use was unchanged${suffix} across the two periods.`
    : `${subject} used ${fmt(Math.abs(measured.delta))}% ${measured.delta < 0?'less':'more'} water${suffix} in the second 30-day period.`;
  const fallback = companyTotal || eastTotal;
  let recommendation = companyTotal
    ? story('Riverloom',companyTotal,' across its two mills')
    : 'East mill used 40% less water per metre of cloth, but 20% more water in total.';
  if (claim.period==='pilot' && evidence) {
    const subject = {company:'Riverloom',east:'East mill',west:'West mill'}[claim.scope];
    recommendation = story(subject,evidence,claim.metric==='intensity'?' per metre of cloth':claim.scope==='company'?' across its two mills':'');
  }
  return {
    status, recommendation, missing, claim,
    auditFigure:claim.period==='pilot' && evidence ? evidence : !companyTotal && !evidence ? eastIntensity : fallback,
    figureLabel:claim.period==='pilot' && evidence ? `${claim.scope} · ${claim.metric === 'total'?'total water':'water per metre'}`
       : !companyTotal && !evidence ? 'East only · water per metre' : companyTotal ? 'Company · total water' : 'East only · total water',
    figures:{eastTotal,eastIntensity,westTotal,companyTotal},
  };
}
