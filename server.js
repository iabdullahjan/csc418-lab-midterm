const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

const PORT = process.env.PORT || 3000;

function getDataFile() {
  const dataDir = process.env.DATA_DIR || path.join(__dirname, 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  return path.join(dataDir, 'submissions.json');
}

function loadSubmissions() {
  const file = getDataFile();
  if (!fs.existsSync(file)) return [];
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function saveSubmission(sub) {
  const subs = loadSubmissions();
  subs.push(sub);
  fs.writeFileSync(getDataFile(), JSON.stringify(subs, null, 2));
}

function isValidUrl(url) {
  try {
    const parsed = new URL(url);
    return ['http:', 'https:'].includes(parsed.protocol) && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

const FIELDS = [
  ['name', 'Name'],
  ['reg_no', 'Registration number'],
  ['title', 'Assignment title'],
  ['url', 'Submission URL'],
];

function validate(form) {
  const errors = [];
  for (const [key, label] of FIELDS) {
    if (!form[key]) errors.push(`${label} is required`);
  }
  if (form.url && !isValidUrl(form.url)) {
    errors.push('Submission URL is not valid');
  }
  return errors;
}

function renderPage({ errors = [], message = '', submissions = [] }) {
  const errorHtml = errors.map((e) => `<p style="color:red">${e}</p>`).join('');
  const msgHtml = message ? `<p style="color:green">${message}</p>` : '';
  const rows = submissions
    .map(
      (s) =>
        `<tr><td>${s.name}</td><td>${s.reg_no}</td><td>${s.title}</td><td><a href="${s.url}">${s.url}</a></td></tr>`
    )
    .join('');

  return `<!doctype html>
<html>
<head><title>Assignment Submission Portal</title></head>
<body>
  <h1>Assignment Submission Portal</h1>
  ${msgHtml}
  ${errorHtml}
  <form method="post">
    <p>Name: <input name="name"></p>
    <p>Registration No: <input name="reg_no"></p>
    <p>Assignment Title: <input name="title"></p>
    <p>Submission URL: <input name="url"></p>
    <button type="submit">Submit</button>
  </form>
  <h2>Saved Submissions</h2>
  <table border="1">
    <tr><th>Name</th><th>Reg No</th><th>Title</th><th>URL</th></tr>
    ${rows}
  </table>
</body>
</html>`;
}

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.get('/', (req, res) => {
  res.status(200).send(renderPage({ submissions: loadSubmissions() }));
});

app.post('/', (req, res) => {
  const form = {};
  for (const [key] of FIELDS) {
    form[key] = (req.body[key] || '').trim();
  }
  const errors = validate(form);
  let message = '';
  if (errors.length === 0) {
    saveSubmission(form);
    message = 'Submission saved';
  }
  res
    .status(errors.length ? 400 : 200)
    .send(renderPage({ errors, message, submissions: loadSubmissions() }));
});

if (require.main === module) {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Portal running on http://0.0.0.0:${PORT}`);
  });
}

module.exports = { app, loadSubmissions };