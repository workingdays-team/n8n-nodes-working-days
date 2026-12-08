import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import type { ILoadOptionsFunctions, INodePropertyOptions, INodeType, INodeTypeDescription } from 'n8n-workflow';

interface Country { code: string; name: string; holiday_languages: string; configurations?: Array<{code: string; name: string; is_default: boolean}> }
/** Load public metadata without sending the customer's key. No cross-workflow state is retained. */
async function catalogue(context: ILoadOptionsFunctions): Promise<Country[]> {
 const response = await context.helpers.httpRequest({ method: 'GET', url: 'https://api.workingdays.org/1.3/configurations', json: true });
 if (!Array.isArray(response.countries)) throw new NodeOperationError(context.getNode(), 'Invalid Working Days country catalogue');
 return response.countries;
}

/** Declarative HTTP action: n8n handles credentials, per-item expressions and response pairing. */
export class WorkingDays implements INodeType {
 description: INodeTypeDescription = {
  displayName: 'Working Days', name: 'workingDays', icon: {light: 'file:workingDays.svg', dark: 'file:workingDays.svg'}, group: ['transform'], version: [1, 2],
  subtitle: '={{$parameter.operation}}', usableAsTool: true,
  description: 'Calculate deadlines, analyse periods and get day information from Working Days',
  defaults: {name: 'Working Days'}, inputs: [NodeConnectionTypes.Main], outputs: [NodeConnectionTypes.Main],
  credentials: [{name: 'workingDaysApi', required: true}],
  requestDefaults: {baseURL: 'https://api.workingdays.org/1.3', headers: {Accept: 'application/json'}},
  properties: [
   {displayName: 'Operation', name: 'operation', type: 'options', noDataExpression: true, default: 'getDayInformation', options: [
    {name: 'Add Working Days', value: 'addWorkingDays', action: 'Add working days', description: 'Calculate a deadline by adding or subtracting working days', routing: {request: {method: 'GET', url: '/add_working_days'}}},
    {name: 'Analyse Period', value: 'analysePeriod', action: 'Analyse a period', description: 'Count working days and hours between two inclusive dates', routing: {request: {method: 'GET', url: '/analyse'}}},
    {name: 'Get Day Information', value: 'getDayInformation', action: 'Get day information', description: 'Get working hours, holidays and commemorations for a date', routing: {request: {method: 'GET', url: '/get_info_day'}}},
   ]},
   {displayName: 'Country Name or ID', name: 'countryCode', type: 'options', default: 'US', required: true,
    description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>', typeOptions: {loadOptionsMethod: 'getCountries'},
    routing: {send: {type: 'query', property: 'country_code'}}},
   {displayName: 'Date', name: 'date', type: 'string', default: '', placeholder: '2026-11-11', required: true,
    description: 'Calendar date in YYYY-MM-DD format. No time zone conversion is applied.',
    displayOptions: {show: {operation: ['getDayInformation']}},
    routing: {send: {type: 'query', property: 'date'}}},
   // Operation-specific fields are hidden for other actions, so their query parameters are not sent.
   {displayName: 'Start Date', name: 'startDate', type: 'string', default: '', placeholder: '2026-01-01', required: true,
    description: 'Calendar date in YYYY-MM-DD format, without time zone conversion',
    displayOptions: {show: {operation: ['addWorkingDays', 'analysePeriod']}},
    routing: {send: {type: 'query', property: 'start_date'}}},
   {displayName: 'End Date', name: 'endDate', type: 'string', default: '', placeholder: '2026-01-31', required: true,
    description: 'Inclusive end date in YYYY-MM-DD format. Must not precede the start date.',
    displayOptions: {show: {operation: ['analysePeriod']}},
    routing: {send: {type: 'query', property: 'end_date'}}},
   {displayName: 'Working Days', name: 'increment', type: 'number', default: 10, required: true,
    typeOptions: {numberPrecision: 0},
    description: 'Non-zero integer. Positive adds working days; negative subtracts them. The API validates its request limits.',
    displayOptions: {show: {operation: ['addWorkingDays']}},
    routing: {send: {type: 'query', property: 'increment'}}},
   // Match the API default, but send an explicit 0/1 to avoid ambiguous boolean query serialization.
   {displayName: 'Include Start Date', name: 'includeStart', type: 'boolean', default: true,
    description: 'Whether the start date counts if it is a working day',
    displayOptions: {show: {'@version': [1], operation: ['addWorkingDays']}},
    routing: {send: {type: 'query', property: 'include_start', value: '={{$value ? 1 : 0}}'}}},
   {displayName: 'Start Time', name: 'startTime', type: 'string', default: '00:00',
    description: 'Local start time in HH:MM format. The default includes the whole first day.',
    displayOptions: {show: {'@version': [1], operation: ['analysePeriod']}},
    routing: {send: {type: 'query', property: 'start_time'}}},
   {displayName: 'End Time', name: 'endTime', type: 'string', default: '23:59',
    description: 'Local end time in HH:MM format. The default includes the whole last day.',
    displayOptions: {show: {'@version': [1], operation: ['analysePeriod']}},
    routing: {send: {type: 'query', property: 'end_time'}}},
   {displayName: 'Calendar', name: 'calendarMode', type: 'options', default: 'preset', options: [
    {name: 'Preset Configuration', value: 'preset'}, {name: 'Custom Profile', value: 'profile'},
   ]},
   {displayName: 'Configuration Name or ID', name: 'configuration', type: 'options', default: '',
    description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
    typeOptions: {loadOptionsMethod: 'getConfigurations', loadOptionsDependsOn: ['countryCode']},
    displayOptions: {show: {calendarMode: ['preset']}},
    routing: {send: {type: 'query', property: 'configuration', value: '={{$value || undefined}}'}}},
   {displayName: 'Profile ID', name: 'profileId', type: 'string', default: '', required: true,
    description: 'Six-character profile ID from the Working Days website for the selected country',
    displayOptions: {show: {calendarMode: ['profile']}}, routing: {send: {type: 'query', property: 'profile_id'}}},
   {displayName: 'Holiday Language Name or ID', name: 'holidayLanguage', type: 'options', default: '',
    description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
    typeOptions: {loadOptionsMethod: 'getHolidayLanguages', loadOptionsDependsOn: ['countryCode']},
    displayOptions: {show: {'@version': [1]}},
    routing: {send: {type: 'query', property: 'holiday_language', value: '={{$value || undefined}}'}}},
   // Version 1 remains available so saved workflows keep their original field
   // paths, expressions and defaults. New nodes use version 2's Options UI.
   {displayName: 'Options', name: 'options', type: 'collection', placeholder: 'Add Option', default: {},
    displayOptions: {show: {'@version': [2]}},
    options: [
     {displayName: 'End Time', name: 'endTime', type: 'string', default: '23:59',
      description: 'Local end time in HH:MM format. The default includes the whole last day.',
      displayOptions: {show: {'/operation': ['analysePeriod']}},
      routing: {send: {type: 'query', property: 'end_time'}}},
     {displayName: 'Holiday Language Name or ID', name: 'holidayLanguage', type: 'options', default: '',
      description: 'Choose from the list, or specify an ID using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
      typeOptions: {loadOptionsMethod: 'getHolidayLanguages', loadOptionsDependsOn: ['countryCode']},
      routing: {send: {type: 'query', property: 'holiday_language', value: '={{$value || undefined}}'}}},
     {displayName: 'Include Start Date', name: 'includeStart', type: 'boolean', default: true,
      description: 'Whether the start date counts if it is a working day',
      displayOptions: {show: {'/operation': ['addWorkingDays']}},
      routing: {send: {type: 'query', property: 'include_start', value: '={{$value ? 1 : 0}}'}}},
     {displayName: 'Start Time', name: 'startTime', type: 'string', default: '00:00',
      description: 'Local start time in HH:MM format. The default includes the whole first day.',
      displayOptions: {show: {'/operation': ['analysePeriod']}},
      routing: {send: {type: 'query', property: 'start_time'}}},
    ]},
  ],
 };
 methods = {loadOptions: {
  /** Return current supported countries, using their ISO codes as stored values. */
  async getCountries(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
   return (await catalogue(this)).map(c => ({name: c.name, value: c.code})).sort((a,b) => a.name.localeCompare(b.name));
  },
  /** An empty value selects the API default; explicit presets retain their API code/name. */
  async getConfigurations(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
   const country = (await catalogue(this)).find(c => c.code === this.getCurrentNodeParameter('countryCode'));
   return [{name: 'Country Default', value: ''}, ...(country?.configurations ?? []).map(c => ({name: c.name + (c.is_default ? ' (default)' : ''), value: c.code || c.name}))];
  },
  /** Only advertise holiday languages actually supported by this country. */
  async getHolidayLanguages(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
   const country = (await catalogue(this)).find(c => c.code === this.getCurrentNodeParameter('countryCode'));
   return [{name: 'Country Default', value: ''}, ...(country?.holiday_languages ?? '').split(',').map(language => language.trim()).filter(Boolean).map(language => ({name: language, value: language}))];
  },
 }};
}
