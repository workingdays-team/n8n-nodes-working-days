const {test}=require('node:test');
const assert=require('node:assert/strict');
const {WorkingDays}=require('../dist/nodes/WorkingDays/WorkingDays.node.js');
const {WorkingDaysApi}=require('../dist/credentials/WorkingDaysApi.credentials.js');
const node=new WorkingDays();
const countries=[{code:'US',name:'USA',holiday_languages:'EN,ES',configurations:[{code:'US-US',name:'Federal holidays',is_default:true},{code:'US-CO',name:'Colorado',is_default:false}]},{code:'FR',name:'France',holiday_languages:'FR,EN'}];
function context(code='US',response={countries}) {return {getNode:()=>({name:'Working Days',type:'workingDays',typeVersion:1,position:[0,0],parameters:{}}),getCurrentNodeParameter:()=>code,helpers:{httpRequest:async options=>{assert.equal(options.url,'https://api.workingdays.org/1.3/configurations');assert.equal(options.headers,undefined);return response;}}};}
test('country choices use catalogue ISO codes',async()=>assert.deepEqual(await node.methods.loadOptions.getCountries.call(context()),[{name:'France',value:'FR'},{name:'USA',value:'US'}]));
test('default and regional calendar IDs remain distinct',async()=>assert.deepEqual(await node.methods.loadOptions.getConfigurations.call(context()),[{name:'Country Default',value:''},{name:'Federal holidays (default)',value:'US-US'},{name:'Colorado',value:'US-CO'}]));
test('country without presets can use API default',async()=>assert.deepEqual(await node.methods.loadOptions.getConfigurations.call(context('FR')),[{name:'Country Default',value:''}]));
test('language CSV becomes country-specific options',async()=>assert.deepEqual(await node.methods.loadOptions.getHolidayLanguages.call(context()),[{name:'Country Default',value:''},{name:'EN',value:'EN'},{name:'ES',value:'ES'}]));
test('invalid catalogue fails explicitly',async()=>assert.rejects(node.methods.loadOptions.getCountries.call(context('US',{})),/Invalid/));
test('key only sent in a header; credential check is authenticated',()=>{const c=new WorkingDaysApi();assert.deepEqual(c.authenticate.properties,{headers:{'X-WorkingDays-Client':'n8n',key:'={{$credentials.apiKey}}'}});assert.equal(c.test.request.url,'/get_info_day');});
test('date is a literal calendar date, without timezone conversion',()=>{const p=node.description.properties.find(p=>p.name==='date');assert.equal(p.type,'string');assert.deepEqual(p.routing.send,{type:'query',property:'date'});});
test('default configuration and language are omitted',()=>{for(const key of ['configuration','holidayLanguage']) {const p=node.description.properties.find(p=>p.name===key);assert.equal(p.routing.send.value,'={{$value || undefined}}');}});
test('custom profile and preset fields are mutually exclusive',()=>{const p=node.description.properties;assert.deepEqual(p.find(p=>p.name==='profileId').displayOptions.show,{calendarMode:['profile']});assert.deepEqual(p.find(p=>p.name==='configuration').displayOptions.show,{calendarMode:['preset']});});

// Model n8n's visibility filtering to catch stale fields when an existing node switches operation.
function visibleQueryFields(operation) {
 return node.description.properties.filter(p => p.routing?.send && (!p.displayOptions?.show?.operation || p.displayOptions.show.operation.includes(operation))).map(p => p.routing.send.property);
}
test('operations route to the correct API endpoint without changing the existing default',()=>{
 const p=node.description.properties.find(p=>p.name==='operation');
 assert.equal(p.default,'getDayInformation');
 for(const [operation,url] of [['getDayInformation','/get_info_day'],['addWorkingDays','/add_working_days'],['analysePeriod','/analyse']]) {
  assert.deepEqual(p.options.find(o=>o.value===operation).routing.request,{method:'GET',url});
 }
});
test('switching operation excludes stale date and period query fields',()=>{
 const day=visibleQueryFields('getDayInformation');
 const add=visibleQueryFields('addWorkingDays');
 const analyse=visibleQueryFields('analysePeriod');
 assert.ok(day.includes('date')); assert.ok(!day.includes('start_date'));
 assert.ok(add.includes('start_date')); assert.ok(add.includes('increment')); assert.ok(!add.includes('date')); assert.ok(!add.includes('end_date')); assert.ok(!add.includes('start_time'));
 assert.ok(analyse.includes('start_date')); assert.ok(analyse.includes('end_date')); assert.ok(!analyse.includes('date')); assert.ok(!analyse.includes('increment')); assert.ok(!analyse.includes('include_start'));
});
test('deadline retains signed integers and explicitly serializes inclusion as 0 or 1',()=>{
 const fields=node.description.properties;
 const increment=fields.find(p=>p.name==='increment');
 assert.equal(increment.typeOptions.numberPrecision,0);
 assert.equal(increment.typeOptions.minValue,undefined);
 const include=fields.find(p=>p.name==='includeStart');
 assert.equal(include.default,true);
 assert.equal(include.routing.send.value,'={{$value ? 1 : 0}}');
});
test('period defaults cover complete boundary days without timezone conversion',()=>{
 const fields=node.description.properties;
 for(const name of ['startDate','endDate']) assert.equal(fields.find(p=>p.name===name).type,'string');
 assert.equal(fields.find(p=>p.name==='startTime').default,'00:00');
 assert.equal(fields.find(p=>p.name==='endTime').default,'23:59');
});
