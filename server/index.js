const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const morgan = require('morgan');
const db = require('./db');

const app = express();
app.use(cors());
app.use(bodyParser.json());
app.use(morgan('dev'));


app.get('/projects', (req, res) => {
  db.all('SELECT * FROM projects ORDER BY id', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});
app.post('/projects', (req, res) => {
  const { name, description } = req.body;
  db.run('INSERT INTO projects (name, description) VALUES (?, ?)', [name, description || null], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    db.get('SELECT * FROM projects WHERE id = ?', [this.lastID], (e, row) => res.json(row));
  });
});


app.get('/users', (req, res) => {
  db.all('SELECT * FROM users ORDER BY id', (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});
app.post('/users', (req, res) => {
  const { name } = req.body;
  db.run('INSERT INTO users (name) VALUES (?)', [name], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    db.get('SELECT * FROM users WHERE id = ?', [this.lastID], (e, row) => res.json(row));
  });
});


app.get('/projects/:projectId/tasks', (req, res) => {
  const p = req.params.projectId;
  db.all('SELECT t.*, u.name as assignee_name FROM tasks t LEFT JOIN users u ON t.assignee = u.id WHERE project_id = ? ORDER BY position ASC', [p], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/projects/:projectId/tasks', (req, res) => {
  const p = req.params.projectId;
  const { title, description, status = 'todo', assignee = null, priority = 'normal', position = 0 } = req.body;
  db.run('INSERT INTO tasks (project_id, title, description, status, assignee, priority, position) VALUES (?, ?, ?, ?, ?, ?, ?)', [p, title, description, status, assignee, priority, position], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    db.get('SELECT t.*, u.name as assignee_name FROM tasks t LEFT JOIN users u ON t.assignee=u.id WHERE t.id=?', [this.lastID], (e, row) => res.json(row));
  });
});

app.put('/tasks/:id', (req, res) => {
  const id = req.params.id;
  const { title, description, status, assignee, priority, position } = req.body;
  db.run('UPDATE tasks SET title=?, description=?, status=?, assignee=?, priority=?, position=? WHERE id=?', [title, description, status, assignee, priority, position, id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    db.get('SELECT t.*, u.name as assignee_name FROM tasks t LEFT JOIN users u ON t.assignee=u.id WHERE t.id=?', [id], (e, row) => res.json(row));
  });
});

app.delete('/tasks/:id', (req, res) => {
  const id = req.params.id;
  db.run('DELETE FROM tasks WHERE id=?', [id], function(err) {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: Number(id) });
  });
});


app.put('/projects/:projectId/tasks/reorder', (req, res) => {
  const { updates } = req.body; 
  if (!Array.isArray(updates)) return res.status(400).json({ error: 'updates array required' });
  const stmt = db.prepare('UPDATE tasks SET status=?, position=? WHERE id=?');
  db.serialize(() => {
    updates.forEach(u => stmt.run(u.status, u.position, u.id));
    stmt.finalize();
    res.json({ ok: true });
  });
});

const PORT = process.env.PORT || 3002;
app.listen(PORT, () => console.log(`PM server listening http://localhost:${PORT}`));
