process.env.JWT_SECRET = 'test-secret';
process.env.ALERT_API_KEY = 'test-alert-key';
process.env.NODE_ENV = 'test';
jest.setTimeout(120_000);

const mongoose = require('mongoose');
const os = require('node:os');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const User = require('../src/models/User');
const Service = require('../src/models/Service');
const Incident = require('../src/models/Incident');
const Notification = require('../src/models/Notification');
const { signToken } = require('../src/utils/token');
const escalation = require('../src/jobs/escalation');

let mongo;

const register = (name, email) =>
  request(app).post('/api/auth/register').send({ name, email, password: 'password123' });

const alert = (service, title) =>
  request(app)
    .post('/api/alerts')
    .set('x-api-key', process.env.ALERT_API_KEY)
    .send({ service, title });

const createUser = (name, email, role = 'engineer') =>
  User.create({ name, email, password: 'password123', role });

const createService = (name, users, ackTimeoutSec = 10) =>
  Service.create({
    name,
    ackTimeoutSec,
    escalationPolicy: users.map((user, index) => ({ level: index + 1, user: user._id })),
  });

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri(), { runtimeAdapters: { os } });
  await Promise.all([User.init(), Service.init(), Incident.init(), Notification.init()]);
});

afterEach(async () => {
  if (mongoose.connection.readyState !== 1) return;
  await Promise.all(
    Object.values(mongoose.connection.collections).map((collection) => collection.deleteMany({}))
  );
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe('authentication', () => {
  it('registers the first user as admin, later users as engineers, and authenticates a valid token', async () => {
    const first = await register('First Engineer', 'first@example.com');
    expect(first.status).toBe(201);
    expect(first.body.user.role).toBe('admin');

    const second = await register('Second Engineer', 'second@example.com');
    expect(second.status).toBe(201);
    expect(second.body.user.role).toBe('engineer');

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'first@example.com', password: 'password123' });
    expect(login.status).toBe(200);
    expect(login.body.token).toBeTruthy();

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${login.body.token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe('first@example.com');

    const invalidLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: 'first@example.com', password: 'incorrect' });
    expect(invalidLogin.status).toBe(401);
    expect(invalidLogin.body.message).toBe('Invalid email or password');

    const unauthorized = await request(app).get('/api/auth/me');
    expect(unauthorized.status).toBe(401);
  });
});

describe('alert deduplication', () => {
  it('increments an open matching incident and does not create another notification', async () => {
    const onCall = await createUser('On Call', 'oncall@example.com');
    await createService('checkout', [onCall]);

    const first = await alert('checkout', 'Database unavailable');
    expect(first.status).toBe(201);
    expect(first.body.deduplicated).toBe(false);

    const duplicate = await alert('checkout', '  DATABASE UNAVAILABLE  ');
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.deduplicated).toBe(true);
    expect(duplicate.body.incident._id).toBe(first.body.incident._id);
    expect(duplicate.body.incident.alertCount).toBe(2);
    expect(duplicate.body.incident.timeline.at(-1).type).toBe('alert');
    expect(await Incident.countDocuments()).toBe(1);
    expect(await Notification.countDocuments({ user: onCall._id })).toBe(1);
  });
});

describe('service policy updates', () => {
  it('blocks policy changes with open incidents but allows other edits', async () => {
    const [admin, first, second] = await Promise.all([
      createUser('Admin', 'service-admin@example.com', 'admin'),
      createUser('First On Call', 'service-first@example.com'),
      createUser('Second On Call', 'service-second@example.com'),
    ]);
    const service = await createService('service-with-open-incident', [first]);
    await alert(service.name, 'Active incident');
    const auth = { Authorization: `Bearer ${signToken(admin._id)}` };

    const blocked = await request(app)
      .put(`/api/services/${service._id}`)
      .set(auth)
      .send({
        name: service.name,
        escalationPolicy: [second._id],
      });
    expect(blocked.status).toBe(409);
    expect(blocked.body.message).toMatch(/open incidents/);

    const allowed = await request(app)
      .put(`/api/services/${service._id}`)
      .set(auth)
      .send({
        name: service.name,
        description: 'Updated while incident remains open',
        escalationPolicy: [first._id],
      });
    expect(allowed.status).toBe(200);
    expect(allowed.body.service.description).toBe('Updated while incident remains open');
  });

  it('allows policy changes after the service incident is resolved', async () => {
    const [admin, first, second] = await Promise.all([
      createUser('Admin', 'resolved-service-admin@example.com', 'admin'),
      createUser('Resolved First', 'resolved-first@example.com'),
      createUser('Resolved Second', 'resolved-second@example.com'),
    ]);
    const service = await createService('service-after-resolution', [first]);
    const created = await alert(service.name, 'Resolved incident');
    await Incident.findByIdAndUpdate(created.body.incident._id, {
      $set: { status: 'resolved', isOpen: false, resolvedAt: new Date() },
    });

    const updated = await request(app)
      .put(`/api/services/${service._id}`)
      .set('Authorization', `Bearer ${signToken(admin._id)}`)
      .send({
        name: service.name,
        escalationPolicy: [second._id],
      });
    expect(updated.status).toBe(200);
    expect(String(updated.body.service.escalationPolicy[0].user._id)).toBe(String(second._id));
  });
});

describe('incident lifecycle', () => {
  it('allows the assigned engineer to acknowledge and resolve, but rejects another engineer', async () => {
    const [assigned, other] = await Promise.all([
      createUser('Assigned', 'assigned@example.com'),
      createUser('Other', 'other@example.com'),
    ]);
    await createService('payments', [assigned]);
    const created = await alert('payments', 'Payment failures');
    const id = created.body.incident._id;

    const forbidden = await request(app)
      .patch(`/api/incidents/${id}/acknowledge`)
      .set('Authorization', `Bearer ${signToken(other._id)}`);
    expect(forbidden.status).toBe(403);

    const acknowledged = await request(app)
      .patch(`/api/incidents/${id}/acknowledge`)
      .set('Authorization', `Bearer ${signToken(assigned._id)}`);
    expect(acknowledged.status).toBe(200);
    expect(acknowledged.body.incident.status).toBe('acknowledged');
    expect(acknowledged.body.incident.acknowledgedAt).toBeTruthy();
    expect(acknowledged.body.incident.timeline.at(-1).type).toBe('acknowledged');

    const resolved = await request(app)
      .patch(`/api/incidents/${id}/resolve`)
      .set('Authorization', `Bearer ${signToken(assigned._id)}`);
    expect(resolved.status).toBe(200);
    expect(resolved.body.incident.status).toBe('resolved');
    expect(resolved.body.incident.isOpen).toBe(false);
    expect(resolved.body.incident.resolvedAt).toBeTruthy();
    expect(resolved.body.incident.postMortem.summary).toBeTruthy();
    expect(resolved.body.incident.timeline.at(-1).type).toBe('resolved');
  });
});

describe('escalation.runOnce()', () => {
  it('waits until the acknowledgement timeout, escalates once, and marks exhausted incidents', async () => {
    const [first, second, solo] = await Promise.all([
      createUser('First', 'first-oncall@example.com'),
      createUser('Second', 'second-oncall@example.com'),
      createUser('Solo', 'solo-oncall@example.com'),
    ]);
    const multiLevel = await createService('multi-level', [first, second], 10);
    const singleLevel = await createService('single-level', [solo], 10);
    const now = Date.now();

    const waiting = await Incident.create({
      title: 'Still waiting',
      service: multiLevel._id,
      severity: 'P1',
      fingerprint: 'waiting',
      currentLevel: 1,
      assignedTo: first._id,
      triggeredAt: new Date(now - 9_000),
    });
    await escalation.runOnce(now);
    expect((await Incident.findById(waiting._id)).currentLevel).toBe(1);
    expect(await Notification.countDocuments()).toBe(0);

    waiting.triggeredAt = new Date(now - 10_000);
    await waiting.save();
    await escalation.runOnce(now);
    const escalated = await Incident.findById(waiting._id);
    expect(escalated.currentLevel).toBe(2);
    expect(String(escalated.assignedTo)).toBe(String(second._id));
    expect(escalated.lastEscalatedAt.getTime()).toBe(now);
    expect(await Notification.countDocuments({ user: second._id })).toBe(1);

    const exhausted = await Incident.create({
      title: 'No further escalation',
      service: singleLevel._id,
      severity: 'P2',
      fingerprint: 'exhausted',
      currentLevel: 1,
      assignedTo: solo._id,
      triggeredAt: new Date(now - 10_000),
    });
    await escalation.runOnce(now);
    const completed = await Incident.findById(exhausted._id);
    expect(completed.exhausted).toBe(true);
    expect(completed.timeline.at(-1).message).toContain('policy exhausted');
    expect(await Notification.countDocuments({ user: solo._id })).toBe(0);
  });

  it('does not escalate acknowledged incidents', async () => {
    const [first, second] = await Promise.all([
      createUser('Acked First', 'acked-first@example.com'),
      createUser('Acked Second', 'acked-second@example.com'),
    ]);
    const service = await createService('acknowledged-service', [first, second], 10);
    const incident = await Incident.create({
      title: 'Acknowledged issue',
      service: service._id,
      severity: 'P2',
      fingerprint: 'acknowledged',
      status: 'acknowledged',
      currentLevel: 1,
      assignedTo: first._id,
      triggeredAt: new Date(Date.now() - 60_000),
    });

    await escalation.runOnce(Date.now());

    const unchanged = await Incident.findById(incident._id);
    expect(unchanged.currentLevel).toBe(1);
    expect(await Notification.countDocuments()).toBe(0);
  });
});
