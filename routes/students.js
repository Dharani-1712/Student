const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authMiddleware } = require('../middleware');

// GET all students
router.get('/', authMiddleware, (req, res) => {
  const { department, year, status, search } = req.query;
  let query = 'SELECT * FROM students WHERE 1=1';
  const params = [];
  if (department) { query += ' AND department = ?'; params.push(department); }
  if (year) { query += ' AND year = ?'; params.push(year); }
  if (status) { query += ' AND status = ?'; params.push(status); }
  if (search) { query += ' AND (name LIKE ? OR student_id LIKE ? OR email LIKE ?)'; params.push(`%${search}%`, `%${search}%`, `%${search}%`); }
  query += ' ORDER BY created_at DESC';
  const students = db.prepare(query).all(...params);
  res.json(students);
});

// GET single student
router.get('/:id', authMiddleware, (req, res) => {
  const student = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id);
  if (!student) return res.status(404).json({ error: 'Student not found' });
  res.json(student);
});

// POST create student
router.post('/', authMiddleware, (req, res) => {
  const { student_id, name, email, phone, dob, gender, department, year, semester, address, guardian_name, guardian_phone } = req.body;
  if (!student_id || !name || !department || !year) return res.status(400).json({ error: 'Required fields: student_id, name, department, year' });

  const exists = db.prepare('SELECT id FROM students WHERE student_id = ?').get(student_id);
  if (exists) return res.status(400).json({ error: 'Student ID already exists' });

  const id = uuidv4();
  db.prepare(`INSERT INTO students (id, student_id, name, email, phone, dob, gender, department, year, semester, address, guardian_name, guardian_phone) 
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, student_id, name, email||'', phone||'', dob||'', gender||'', department, year, semester||1, address||'', guardian_name||'', guardian_phone||'');
  res.status(201).json({ message: 'Student created', id });
});

// PUT update student
router.put('/:id', authMiddleware, (req, res) => {
  const { name, email, phone, dob, gender, department, year, semester, address, guardian_name, guardian_phone, status } = req.body;
  const student = db.prepare('SELECT id FROM students WHERE id = ?').get(req.params.id);
  if (!student) return res.status(404).json({ error: 'Student not found' });

  db.prepare(`UPDATE students SET name=?, email=?, phone=?, dob=?, gender=?, department=?, year=?, semester=?, address=?, guardian_name=?, guardian_phone=?, status=? WHERE id=?`)
    .run(name, email||'', phone||'', dob||'', gender||'', department, year, semester||1, address||'', guardian_name||'', guardian_phone||'', status||'active', req.params.id);
  res.json({ message: 'Student updated' });
});

// DELETE student
router.delete('/:id', authMiddleware, (req, res) => {
  const student = db.prepare('SELECT id FROM students WHERE id = ?').get(req.params.id);
  if (!student) return res.status(404).json({ error: 'Student not found' });
  db.prepare('DELETE FROM students WHERE id = ?').run(req.params.id);
  res.json({ message: 'Student deleted' });
});

module.exports = router;
