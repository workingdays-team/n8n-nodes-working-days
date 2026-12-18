import type { IAuthenticateGeneric, ICredentialTestRequest, ICredentialType, INodeProperties } from 'n8n-workflow';

/** Direct API credentials. The key stays in an HTTP header, never in the query URL. */
export class WorkingDaysApi implements ICredentialType {
 icon = {light: 'file:../nodes/WorkingDays/workingDays.svg', dark: 'file:../nodes/WorkingDays/workingDays.svg'} as const;
 name = 'workingDaysApi';
 displayName = 'Working Days API';
 documentationUrl = 'https://api.workingdays.org/1.3/api-documentation';
 properties: INodeProperties[] = [
  { displayName: 'API Key', name: 'apiKey', type: 'string', typeOptions: { password: true }, default: '', required: true },
  { displayName: 'Testing the connection consumes one day of API quota.', name: 'quotaNotice', type: 'notice', default: '' },
 ];
 authenticate: IAuthenticateGeneric = { type: 'generic', properties: { headers: { 'X-WorkingDays-Client': 'n8n', key: '={{$credentials.apiKey}}' } } };
 // The public configurations endpoint cannot validate a key. Use a single-day authenticated request.
 test: ICredentialTestRequest = { request: { baseURL: 'https://api.workingdays.org/1.3', url: '/get_info_day', method: 'GET', qs: { country_code: 'US', date: '2026-01-02' } } };
}
