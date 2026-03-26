const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { authMiddleware } = require('../middleware');

function calcGrade(total) {
  if (total >= 90) return 'O';
  if (total >= 80) return 'A+';
  if (total >= 70) return 'A';
  if (total >= 60) return 'B+';
  if (total >= 50) return 'B';
  if (total >= 40) return 'C';
  return 'F';
}

// GET grades
router.get('/', authMiddleware, (req, res) => {
  const { student_id, course_id, semester, academic_year } = req.query;
  let query = `SELECT g.*, s.name as student_name, s.student_id as roll_no, c.name as course_name, c.code as course_code, c.credits
    FROM grades g JOIN students s ON g.student_id = s.id JOIN courses c ON g.course_id = c.id WHERE 1=1`;
  const params = [];
  if (student_id) { query += ' AND g.student_id = ?'; params.push(student_id); }
  if (course_id) { query += ' AND g.course_id = ?'; params.push(course_id); }
  if (semester) { query += ' AND g.semester = ?'; params.push(semester); }
  if (academic_year) { query += ' AND g.academic_year = ?'; params.push(academic_year); }
  res.json(db.prepare(query).all(...params));
});

// POST/PUT save grade
router.post('/', authMiddleware, (req, res) => {
  const { student_id, course_id, internal, midterm, final: finalMark, semester, academic_year } = req.body;
  if (!student_id || !course_id) return res.status(400).json({ error: 'student_id and course_id required' });

  const total = (Number(internal)||0)*0.2 + (Number(midterm)||0)*0.3 + (Number(finalMark)||0)*0.5;
  const grade = calcGrade(total);

  const existing = db.prepare('SELECT id FROM grades WHERE student_id=? AND course_id=? AND semester=? AND academic_year=?')
    .get(student_id, course_id, semester||'', academic_year||'');

  if (existing) {
    db.prepare('UPDATE grades SET internal=?, midterm=?, final=?, total=?, grade=? WHERE id=?')
      .run(internal||0, midterm||0, finalMark||0, total.toFixed(2), grade, existing.id);
    return res.json({ message: 'Grade updated', grade, total: total.toFixed(2) });
  }

  const id = uuidv4();
  db.prepare('INSERT INTO grades (id, student_id, course_id, internal, midterm, final, total, grade, semester, academic_year) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(id, student_id, course_id, internal||0, midterm||0, finalMark||0, total.toFixed(2), grade, semester||'', academic_year||'');
  res.status(201).json({ message: 'Grade saved', grade, total: total.toFixed(2) });
});

module.exports = router;
