import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';

let server;
let baseUrl;

test.before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

async function apiCall(path, options = {}, token = null) {
  const res = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const data = await res.json();
  return { status: res.status, data };
}

test('Health endpoint responds OK', async () => {
  const { status, data } = await apiCall('/health');
  assert.equal(status, 200);
  assert.equal(data.status, 'ok');
});

test('End-to-end Auth, Ticket LangGraph AI Triage, RAG Policy Assistant, Radar & Approval', async () => {
  // 1. Login as Employee
  const empLogin = await apiCall('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'employee@workzen.ai', password: 'WorkZen@2026' }),
  });
  assert.equal(empLogin.status, 200);
  assert.ok(empLogin.data.token);
  const empToken = empLogin.data.token;

  // 2. Employee cannot access HR Radar (RBAC)
  const forbidden = await apiCall('/ai/radar', {}, empToken);
  assert.equal(forbidden.status, 403);

  // 3. Employee submits a new ticket -> LangGraph runs Smart Triage, Duplicate Check, Policy RAG & Approval Gate
  const created = await apiCall(
    '/tickets',
    {
      method: 'POST',
      body: JSON.stringify({
        title: 'Direct deposit bank routing update for Friday payroll',
        description: 'I need to update my direct deposit routing number before the next bi-weekly paycheck.',
        runSyncAI: true,
      }),
    },
    empToken
  );
  assert.equal(created.status, 201);
  assert.equal(created.data.ticket.category, 'Payroll');
  assert.ok(created.data.ticket.aiExecutions.length >= 4);

  // 4. Employee asks RAG Policy Assistant
  const ragRes = await apiCall(
    '/ai/policy-ask',
    {
      method: 'POST',
      body: JSON.stringify({ question: 'How much is the home office stipend?' }),
    },
    empToken
  );
  assert.equal(ragRes.status, 200);
  assert.ok(ragRes.data.answer.length > 10);

  // 5. Login as HR & inspect Radar + Approve ticket
  const hrLogin = await apiCall('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'hr@workzen.ai', password: 'WorkZen@2026' }),
  });
  assert.equal(hrLogin.status, 200);
  const hrToken = hrLogin.data.token;

  const radar = await apiCall('/ai/radar', {}, hrToken);
  assert.equal(radar.status, 200);
  assert.ok(radar.data.clusters.length >= 1);

  const approve = await apiCall(
    `/tickets/${created.data.ticket.id}/approve`,
    {
      method: 'POST',
      body: JSON.stringify({ decision: 'APPROVED' }),
    },
    hrToken
  );
  assert.equal(approve.status, 200);
  assert.equal(approve.data.ticket.status, 'RESOLVED');
});
