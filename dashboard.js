const express = require('express');
const router = express.Router();
const { db } = require('../db');
const { authMiddleware } = require('../middleware');

router.get('/stats', authMiddleware, (req, res) => {
  const totalStudents = db.prepare('SELECT COUNT(*) as count FROM students WHERE status="active"').get().count;
  const totalCourses = db.prepare('SELECT COUNT(*) as count FROM courses').get().count;
  const totalDepts = db.prepare('SELECT COUNT(DISTINCT department) as count FROM students').get().count;

  const deptBreakdown = db.prepare(`SELECT department, COUNT(*) as count FROM students WHERE status='active' GROUP BY department ORDER BY count DESC`).all();
  const yearBreakdown = db.prepare(`SELECT year, COUNT(*) as count FROM students WHERE status='active' GROUP BY year ORDER BY year`).all();

  const recentStudents = db.prepare('SELECT id, student_id, name, department, year, created_at FROM students ORDER BY created_at DESC LIMIT 5').all();

  const attendanceSummary = db.prepare(`
    SELECT ROUND(AVG(pct),1) as avg_attendance FROM (
      SELECT student_id, course_id,
        SUM(CASE WHEN status='present' THEN 1 ELSE 0 END)*100.0/COUNT(*) as pct
      FROM attendance GROUP BY student_id, course_id
    )`).get();

  const gradeDistribution = db.prepare(`SELECT grade, COUNT(*) as count FROM grades GROUP BY grade ORDER BY grade`).all();

  const topStudents = db.prepare(`
    SELECT s.name, s.student_id as roll_no, s.department, ROUND(AVG(g.total),1) as avg_score
    FROM grades g JOIN students s ON g.student_id = s.id
    GROUP BY g.student_id ORDER BY avg_score DESC LIMIT 5`).all();

  res.json({
    totalStudents, totalCourses, totalDepts,
    deptBreakdown, yearBreakdown, recentStudents,
    avgAttendance: attendanceSummary?.avg_attendance || 0,
    gradeDistribution, topStudents
  });
});

module.exports = router;
