const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { app, loadSubmissions } = require('../server');

const VALID = {
  name: 'Ali',
  reg_no: 'FA23-BSE-001',
  title: 'Lab 1',
  url: 'https://github.com/ali/lab1',
};

let tmpDir;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'portal-test-'));
  process.env.DATA_DIR = tmpDir;
});

afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test('valid submission is saved and listed', async () => {
  const res = await request(app).post('/').type('form').send(VALID);
  expect(res.status).toBe(200);
  expect(res.text).toContain('Submission saved');

  const page = await request(app).get('/');
  expect(page.text).toContain('FA23-BSE-001');
  expect(page.text).toContain('https://github.com/ali/lab1');
});

test('missing registration number is rejected', async () => {
  const res = await request(app)
    .post('/')
    .type('form')
    .send({ ...VALID, reg_no: '' });
  expect(res.status).toBe(400);
  expect(res.text).toContain('Registration number is required');
  expect(loadSubmissions()).toEqual([]);
});

test('invalid URL is rejected and not saved', async () => {
  const res = await request(app)
    .post('/')
    .type('form')
    .send({ ...VALID, url: 'not-a-url' });
  expect(res.status).toBe(400);
  expect(res.text).toContain('Submission URL is not valid');
  expect(loadSubmissions()).toEqual([]);
});
