const {test}=require('node:test');
const assert=require('node:assert/strict');
const {NodeHelpers}=require('n8n-workflow');
const {WorkingDays}=require('../dist/nodes/WorkingDays/WorkingDays.node.js');
const type=new WorkingDays();
const optional=['includeStart','startTime','endTime','holidayLanguage'];
/** Use n8n's own parameter normalization to simulate reopening a saved node. */
function normalized(version, parameters) {
 const node={name:'Working Days',type:'n8n-nodes-working-days.workingDays',typeVersion:version,position:[0,0],parameters};
 return NodeHelpers.getNodeParameters(type.description.properties,parameters,true,false,node,type.description);
}
test('new node version exposes optional inputs only in Options; v1 stays supported',()=>{
 assert.deepEqual(type.description.version,[1,2]);
 for(const operation of ['getDayInformation','addWorkingDays','analysePeriod']) {
  const parameters={operation,countryCode:'FR',options:{}};
  const node={typeVersion:2,parameters};
  const visible=type.description.properties.filter(p=>NodeHelpers.displayParameter(parameters,p,node,type.description));
  assert.ok(visible.some(p=>p.name==='options' && p.type==='collection'));
  for(const name of optional) assert.ok(!visible.some(p=>p.name===name));
 }
 assert.equal(type.description.usableAsTool,true);
});
test('saved version 1 keeps explicit false, language and per-item expressions',()=>{
 const values={operation:'addWorkingDays',startDate:'={{$json.date}}',increment:'={{$json.days}}',includeStart:false,holidayLanguage:'ES'};
 const params=normalized(1,values);
 for(const [key,value] of Object.entries(values)) assert.equal(params[key],value);
 assert.ok(!('options' in params));
 const period=normalized(1,{operation:'analysePeriod',startTime:'08:15',endTime:'17:45',holidayLanguage:'DE'});
 assert.equal(period.startTime,'08:15'); assert.equal(period.endTime,'17:45'); assert.equal(period.holidayLanguage,'DE');
});
test('saved version 1 retains its defaults when optional properties were never stored',()=>{
 assert.equal(normalized(1,{operation:'addWorkingDays'}).includeStart,true);
 const period=normalized(1,{operation:'analysePeriod'});
 assert.equal(period.startTime,'00:00'); assert.equal(period.endTime,'23:59'); assert.equal(period.holidayLanguage,'');
});
test('version 2 preserves selected Options and drops options from other operations',()=>{
 const opts={includeStart:false,startTime:'08:15',endTime:'17:45',holidayLanguage:'EN'};
 assert.deepEqual(normalized(2,{operation:'addWorkingDays',options:opts}).options,{holidayLanguage:'EN',includeStart:false});
 assert.deepEqual(normalized(2,{operation:'analysePeriod',options:opts}).options,{endTime:'17:45',holidayLanguage:'EN',startTime:'08:15'});
 assert.deepEqual(normalized(2,{operation:'getDayInformation',options:opts}).options,{holidayLanguage:'EN'});
 assert.deepEqual(normalized(2,{operation:'addWorkingDays'}).options,{});
});
test('options support expressions and AI-generated values without changing saved strings',()=>{
 const options={includeStart:'={{$json.includeStart}}',holidayLanguage:"={{$fromAI('language', 'Holiday language', 'string')}}"};
 assert.deepEqual(normalized(2,{operation:'addWorkingDays',options}).options,options);
});
test('bundled workflows use version 2 and nest optional settings',()=>{
 for(const filename of require('node:fs').readdirSync(require('node:path').join(__dirname,'../examples'))) {
  const example=require('../examples/'+filename);
  const node=example.nodes.find(n=>n.type==='n8n-nodes-working-days.workingDays');
  assert.equal(node.typeVersion,2);
  for(const key of optional) assert.ok(!(key in node.parameters));
  assert.deepEqual(normalized(2,node.parameters).options,node.parameters.options);
 }
});
