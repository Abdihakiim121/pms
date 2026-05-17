/**
 * Generates PMS-Backend.postman_collection.json
 * Run: node postman/generate-postman-collection.mjs
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));

const loginTest = `
const j = pm.response.json();
const d = j.data;
if (d && d.accessToken) {
  pm.collectionVariables.set('accessToken', d.accessToken);
  pm.collectionVariables.set('refreshToken', d.refreshToken);
}
`.trim();

const refreshTest = `
const j = pm.response.json();
const d = j.data;
if (d && d.accessToken) {
  pm.collectionVariables.set('accessToken', d.accessToken);
  pm.collectionVariables.set('refreshToken', d.refreshToken);
}
`.trim();

const U = (path) => `{{baseUrl}}${path}`;

const jsonBody = (obj) => ({
  mode: 'raw',
  raw: JSON.stringify(obj, null, 2),
  options: { raw: { language: 'json' } },
});

const bearerReq = (method, path, name, body, desc = '') => ({
  name,
  ...(desc ? { description: desc } : {}),
  request: {
    method,
    ...(body
      ? {
          header: [{ key: 'Content-Type', value: 'application/json' }],
          body,
        }
      : {}),
    url: U(path),
  },
});

const noBody = (method, path, name, desc = '') => ({
  name,
  ...(desc ? { description: desc } : {}),
  request: {
    method,
    url: U(path),
  },
});

const publicReq = (method, path, name, body, testScript) => ({
  name,
  event: testScript
    ? [{ listen: 'test', script: { exec: testScript.split('\n'), type: 'text/javascript' } }]
    : undefined,
  request: {
    auth: { type: 'noauth' },
    method,
    header: [{ key: 'Content-Type', value: 'application/json' }],
    body: body ?? undefined,
    url: U(path),
  },
});

const collection = {
  info: {
    name: 'PMS Backend API',
    description:
      'Property Management System (NestJS). Import **PMS-Backend.postman_environment.json** and select it.\n\n1. Run **Auth / Login** — tests copy tokens into collection variables.\n2. Other folders use **Bearer {{accessToken}}**.\n\nResponses: `{ statusCode, message, data }` unless PDF download.',
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  variable: [
    { key: 'baseUrl', value: 'http://localhost:3000' },
    { key: 'accessToken', value: '' },
    { key: 'refreshToken', value: '' },
    { key: 'branchId', value: '' },
    { key: 'propertyId', value: '' },
    { key: 'unitId', value: '' },
    { key: 'tenantId', value: '' },
    { key: 'leaseId', value: '' },
    { key: 'scheduleId', value: '' },
    { key: 'paymentId', value: '' },
    { key: 'maintenanceId', value: '' },
  ],
  auth: {
    type: 'bearer',
    bearer: [{ key: 'token', value: '{{accessToken}}', type: 'string' }],
  },
  item: [
    {
      name: 'Auth',
      item: [
        publicReq(
          'POST',
          '/auth/login',
          'Login',
          jsonBody({
            email: 'admin@pms.local',
            password: 'ChangeMeNow!1',
          }),
          loginTest,
        ),
        {
          name: 'Refresh tokens',
          event: [
            {
              listen: 'test',
              script: { exec: refreshTest.split('\n'), type: 'text/javascript' },
            },
          ],
          request: {
            auth: { type: 'noauth' },
            method: 'POST',
            header: [{ key: 'Content-Type', value: 'application/json' }],
            body: jsonBody({ refreshToken: '{{refreshToken}}' }),
            url: U('/auth/refresh'),
            description:
              'Body field `refreshToken` must contain the JWT refresh token string (not only Bearer header).',
          },
        },
        bearerReq('POST', '/auth/logout', 'Logout'),
      ],
    },
    {
      name: 'Branches (super_admin)',
      description: 'Requires role super_admin.',
      item: [
        noBody('GET', '/branches', 'List branches'),
        bearerReq('POST', '/branches', 'Create branch', jsonBody({
          name: 'Main Branch',
          location: 'Nairobi CBD',
          phone: '+254700000001',
          isActive: true,
        })),
        noBody('GET', '/branches/{{branchId}}', 'Get branch by id'),
        bearerReq('PATCH', '/branches/{{branchId}}', 'Update branch', jsonBody({
          name: 'Main Branch (updated)',
        })),
        noBody('DELETE', '/branches/{{branchId}}', 'Delete branch'),
      ],
    },
    {
      name: 'Properties',
      item: [
        noBody('GET', '/properties?page=1&limit=10', 'List properties'),
        noBody('GET', '/properties?branchId={{branchId}}&search=Acacia', 'List properties (branch + search)'),
        noBody('GET', '/properties/{{propertyId}}', 'Get property'),
        bearerReq(
          'POST',
          '/properties',
          'Create property',
          jsonBody({
            branchId: '{{branchId}}',
            name: 'Sunset Apartments',
            address: '123 Kimathi St',
            ownerName: 'Jane Doe',
            ownerPhone: '+254712345678',
            type: 'APARTMENT',
            status: 'ACTIVE',
            description: 'Optional',
            images: [],
          }),
        ),
        bearerReq('PATCH', '/properties/{{propertyId}}', 'Update property', jsonBody({ status: 'ACTIVE' })),
        noBody('DELETE', '/properties/{{propertyId}}', 'Soft-delete property'),
      ],
    },
    {
      name: 'Units',
      item: [
        noBody('GET', '/units?page=1&limit=10', 'List units'),
        noBody(
          'GET',
          '/units?branchId={{branchId}}&propertyId={{propertyId}}&status=VACANT',
          'List units (filters)',
        ),
        noBody('GET', '/units/{{unitId}}', 'Get unit'),
        bearerReq(
          'POST',
          '/units',
          'Create unit',
          jsonBody({
            propertyId: '{{propertyId}}',
            unitNumber: 'A-101',
            floor: 1,
            bedrooms: 2,
            bathrooms: 1,
            rentAmount: '45000.00',
            status: 'VACANT',
          }),
        ),
        bearerReq('PATCH', '/units/{{unitId}}', 'Update unit', jsonBody({ rentAmount: '46000.00' })),
        noBody('DELETE', '/units/{{unitId}}', 'Delete unit'),
      ],
    },
    {
      name: 'Tenants',
      item: [
        noBody('GET', '/tenants?page=1&limit=10', 'List tenants'),
        noBody('GET', '/tenants/{{tenantId}}', 'Get tenant'),
        bearerReq(
          'POST',
          '/tenants',
          'Create tenant',
          jsonBody({
            branchId: '{{branchId}}',
            fullName: 'John Kamau',
            phone: '+254711222333',
            email: 'john@example.com',
          }),
        ),
        bearerReq('PATCH', '/tenants/{{tenantId}}', 'Update tenant', jsonBody({ phone: '+254711222334' })),
        noBody('DELETE', '/tenants/{{tenantId}}', 'Delete tenant (soft)'),
        {
          name: 'Upload tenant document',
          request: {
            method: 'POST',
            header: [],
            body: {
              mode: 'formdata',
              formdata: [
                { key: 'file', type: 'file', src: [] },
                { key: 'type', value: 'ID_COPY', type: 'text' },
              ],
            },
            url: U('/tenants/{{tenantId}}/documents'),
          },
        },
      ],
    },
    {
      name: 'Leases',
      item: [
        noBody('GET', '/leases?page=1&limit=15', 'List leases'),
        bearerReq(
          'POST',
          '/leases',
          'Create lease',
          jsonBody({
            tenantId: '{{tenantId}}',
            unitId: '{{unitId}}',
            startDate: '2026-01-01',
            endDate: '2026-12-31',
            monthlyRent: '45000.00',
            deposit: '45000.00',
          }),
        ),
        noBody('GET', '/leases/{{leaseId}}', 'Get lease'),
        noBody('GET', '/leases/{{leaseId}}/schedules', 'List payment schedules for lease'),
        noBody('PATCH', '/leases/{{leaseId}}/terminate', 'Terminate lease'),
      ],
    },
    {
      name: 'Payments',
      item: [
        noBody('GET', '/payments?page=1&limit=10', 'List payment schedules'),
        noBody(
          'GET',
          '/payments?branchId={{branchId}}&month=2026-06&status=PENDING',
          'List schedules (filters)',
        ),
        noBody('GET', '/payments/overdue?branchId={{branchId}}', 'Overdue by branch'),
        noBody('GET', '/payments/{{paymentId}}/receipt', 'Download receipt PDF'),
        bearerReq(
          'POST',
          '/payments',
          'Record payment',
          jsonBody({
            scheduleId: '{{scheduleId}}',
            amount: '45000.00',
            method: 'MOBILE_MONEY',
            reference: 'MPESA123',
            notes: null,
          }),
        ),
      ],
    },
    {
      name: 'Maintenance',
      item: [
        noBody('GET', '/maintenance?page=1&limit=10', 'List requests'),
        bearerReq(
          'POST',
          '/maintenance',
          'Create maintenance request',
          jsonBody({
            unitId: '{{unitId}}',
            tenantId: '{{tenantId}}',
            title: 'Leaking tap',
            description: 'Kitchen sink drips',
            cost: '500.00',
          }),
        ),
        bearerReq('PATCH', '/maintenance/{{maintenanceId}}', 'Update request', jsonBody({ status: 'IN_PROGRESS' })),
        noBody('DELETE', '/maintenance/{{maintenanceId}}', 'Delete request'),
      ],
    },
    {
      name: 'Notifications',
      item: [
        noBody('GET', '/notifications/logs?branchId={{branchId}}', 'Notification logs'),
        noBody('POST', '/notifications/send-reminders?branchId={{branchId}}', 'Send bulk reminders'),
      ],
    },
    {
      name: 'Reports',
      item: [
        noBody('GET', '/reports/dashboard?branchId={{branchId}}', 'Dashboard KPIs'),
        noBody('GET', '/reports/revenue?branchId={{branchId}}&year=2026', 'Monthly revenue'),
        noBody('GET', '/reports/occupancy?branchId={{branchId}}&propertyId={{propertyId}}', 'Occupancy'),
        noBody('GET', '/reports/overdue?branchId={{branchId}}', 'Overdue report'),
        noBody('GET', '/reports/history?tenantId={{tenantId}}', 'Tenant payment history'),
      ],
    },
  ],
};

// Remove undefined event keys
function clean(obj) {
  if (Array.isArray(obj)) return obj.map(clean);
  if (obj && typeof obj === 'object') {
    const o = {};
    for (const [k, v] of Object.entries(obj)) {
      if (v === undefined) continue;
      o[k] = clean(v);
    }
    return o;
  }
  return obj;
}

const out = join(__dirname, 'PMS-Backend.postman_collection.json');
writeFileSync(out, JSON.stringify(clean(collection), null, 2), 'utf8');
console.log('Wrote', out);
