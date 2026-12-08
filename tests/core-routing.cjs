// Optional integration suite against the host n8n-core installation.
// Set N8N_CORE_ROUTING_FILE to its dist/execution-engine/routing-node.js file.
// Uses the real n8n expression and routing engines, without HTTP or credentials.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {Workflow}=require('n8n-workflow');
const {RoutingNode}=require(process.env.N8N_CORE_ROUTING_FILE);
const {WorkingDays}=require('../dist/nodes/WorkingDays/WorkingDays.node.js');
const type=new WorkingDays();
/** Build the same request options as n8n, evaluating per-item expressions. */
function request(version,parameters,itemIndex=0) {
 const saved={name:'Working Days',type:'n8n-nodes-working-days.workingDays',typeVersion:version,position:[0,0],parameters};
 const workflow=new Workflow({id:'test',nodes:[saved],connections:{},active:false,nodeTypes:{getByNameAndVersion:()=>type}});
 const node=workflow.getNode(saved.name);
 const connectionInputData=[{json:{date:'2027-01-04',days:10,include:false,language:'FR'}},{json:{date:'2027-02-01',days:-12,include:true,language:'EN'}}];
 const context={node,nodeType:type,workflow,mode:'manual',connectionInputData,runExecutionData:null};
 const routing=new RoutingNode(context,type);
 const evaluate=value=>workflow.expression.getParameterValue(value,null,0,itemIndex,node.name,connectionInputData,'manual',{},undefined,false);
 const single={getNodeParameter:path=>evaluate(path.split('.').reduce((value,key)=>value?.[key],node.parameters)),getExecuteData:()=>undefined};
 const result={qs:{}};
 for(const field of type.description.properties) {
  const routed=routing.getRequestOptionsFromParameters(single,field,itemIndex,0,'',{$version:version});
  if(!routed) continue;
  Object.assign(result.qs,routed.options.qs);
  if(routed.options.url) result.url=routed.options.url;
 }
 // Undefined query values are omitted by the HTTP request serializer.
 for(const key of Object.keys(result.qs)) if(result.qs[key]===undefined) delete result.qs[key];
 return result;
}
test('real routing preserves equivalent old and new queries for all operations',()=>{
 for(const [operation,fields,options] of [
  ['getDayInformation',{date:'2027-01-01'},{holidayLanguage:'FR'}],
  ['addWorkingDays',{startDate:'2027-01-04',increment:10},{includeStart:false,holidayLanguage:'EN'}],
  ['analysePeriod',{startDate:'2027-01-04',endDate:'2027-01-08'},{startTime:'08:15',endTime:'17:45',holidayLanguage:'DE'}],
 ]) {
  const base={operation,countryCode:'FR',calendarMode:'preset',configuration:'',...fields};
  assert.deepEqual(request(1,{...base,...options}),request(2,{...base,options}));
 }
});
test('real routing evaluates false and true expressions per input item for both versions',()=>{
 const base={operation:'addWorkingDays',countryCode:'FR',startDate:'={{$json.date}}',increment:'={{$json.days}}'};
 const options={includeStart:'={{$json.include}}',holidayLanguage:'={{$json.language}}'};
 for(const index of [0,1]) {
  const modern=request(2,{...base,options},index);
  assert.deepEqual(request(1,{...base,...options},index),modern);
  assert.equal(modern.qs.include_start,index);
  assert.equal(modern.qs.increment,index===0?10:-12);
  assert.equal(modern.qs.start_date,index===0?'2027-01-04':'2027-02-01');
 }
});
test('real routing does not leak stale options after switching operation',()=>{
 const options={includeStart:false,startTime:'08:00',endTime:'17:00',holidayLanguage:'FR'};
 const result=request(2,{operation:'getDayInformation',countryCode:'FR',date:'2027-01-01',options});
 assert.deepEqual(result,{url:'/get_info_day',qs:{country_code:'FR',date:'2027-01-01',holiday_language:'FR'}});
});
test('real routing of empty Options leaves API defaults and custom profile selection intact',()=>{
 const result=request(2,{operation:'addWorkingDays',countryCode:'FR',startDate:'2027-01-04',increment:10,calendarMode:'profile',profileId:'ABC123',options:{}});
 assert.deepEqual(result,{url:'/add_working_days',qs:{country_code:'FR',start_date:'2027-01-04',increment:10,profile_id:'ABC123'}});
});
