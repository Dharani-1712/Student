const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authMiddleware } = require('../middleware');

// GET attendance for a course on a date
router.get('/', authMiddleware, (req, res) => {
  const { course_id, date, student_id } = req.query;
  let query = `SELECT a.*, s.name as student_name, s.student_id as roll_no, c.name as course_name, c.code as course_code
    FROM attendance a JOIN students s ON a.student_id = s.id JOIN courses c ON a.course_id = c.id WHERE 1=1`;
  const params = [];
  if (course_id) { query += ' AND a.course_id = ?'; params.push(course_id); }
  if (date) { query += ' AND a.date = ?'; params.push(date); }
  if (student_id) { query += ' AND a.student_id = ?'; params.push(student_id); }
  query += ' ORDER BY a.date DESC';
  res.json(db.prepare(query).all(...params));
});

// GET attendance summary per student per course
router.get('/summary', authMiddleware, (req, res) => {
  const { course_id, student_id } = req.query;
  let query = `SELECT a.student_id, a.course_id, s.name as student_name, s.student_id as roll_no,
    c.name as course_name, c.code as course_code,
    COUNT(*) as total_classes,
    SUM(CASE WHEN a.status='present' THEN 1 ELSE 0 END) as present_count,
    ROUND(SUM(CASE WHEN a.status='present' THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 1) as percentage
    FROM attendance a JOIN students s ON a.student_id = s.id JOIN courses c ON a.course_id = c.id WHERE 1=1`;
  const params = [];
  if (course_id) { query += ' AND a.course_id = ?'; params.push(course_id); }
  if (student_id) { query += ' AND a.student_id = ?'; params.push(student_id); }
  query += ' GROUP BY a.student_id, a.course_id ORDER BY s.name';
  res.json(db.prepare(query).all(...params));
});

// POST mark attendance (bulk)
router.post('/', authMiddleware, (req, res) => {
  const { course_id, date, records } = req.body;
  // records: [{ student_id, status }]
  if (!course_id || !date || !records?.length) return res.status(400).json({ error: 'course_id, date and records required' });

  const insert = db.prepare(`INSERT OR REPLACE INTO attendance (id, student_id, course_id, date, status) VALUES (?, ?, ?, ?, ?)`);
  const insertMany = db.transaction((recs) => {
    for (const r of recs) insert.run(uuidv4(), r.student_id, course_id, date, r.status || 'present');
  });
  insertMany(records);
  res.json({ message: `Attendance marked for ${records.length} students` });
});

module.exports = router;
