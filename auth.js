const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { db } = require('../db');
const { JWT_SECRET, authMiddleware } = require('../middleware');

// Firebase Admin SDK — verifies Google ID tokens from the frontend
let firebaseAdmin = null;
try {
  firebaseAdmin = require('firebase-admin');
  // If you have a service account JSON, initialise like this:
  // const serviceAccount = require('./serviceAccountKey.json');
  // firebaseAdmin.initializeApp({ credential: firebaseAdmin.credential.cert(serviceAccount) });
  //
  // For quick dev without a service account, we use the public Google certs approach below.
  if (!firebaseAdmin.apps.length) {
    firebaseAdmin.initializeApp({
      projectId: 'student-ef9fa',   // ← your Firebase project ID
    });
  }
  console.log('🔥 Firebase Admin initialised');
} catch (e) {
  console.warn('⚠️  firebase-admin not installed. Run: npm install firebase-admin');
}

// ── Verify Firebase ID token → returns decoded payload ──────────────────────
async function verifyFirebaseToken(idToken) {
  if (firebaseAdmin) {
    const decoded = await firebaseAdmin.auth().verifyIdToken(idToken);
    return decoded;          // { uid, email, name, picture, email_verified, ... }
  }
  // Fallback for dev: decode without verifying (DO NOT use in production)
  console.warn('⚠️  Verifying token without firebase-admin (dev-only fallback)');
  const parts = idToken.split('.');
  if (parts.length !== 3) throw new Error('Invalid Firebase token format');
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  // Map Firebase fields
  return {
    uid:     payload.user_id || payload.sub,
    email:   payload.email,
    name:    payload.name,
    picture: payload.picture,
    email_verified: payload.email_verified,
  };
}

// ══════════════════════════════════════════════════════════════════════════════
// POST /api/auth/firebase-login
// Body: { idToken: "<Firebase ID token>", loginType: "staff"|"student" }
// ══════════════════════════════════════════════════════════════════════════════
router.post('/firebase-login', async (req, res) => {
  const { idToken, loginType } = req.body;
  if (!idToken) return res.status(400).json({ error: 'Firebase ID token required' });

  let firebaseUser;
  try {
    firebaseUser = await verifyFirebaseToken(idToken);
  } catch (err) {
    return res.status(401).json({ error: 'Invalid Firebase token: ' + err.message });
  }

  const { uid: googleId, email, name, picture } = firebaseUser;
  if (!googleId || !email) return res.status(400).json({ error: 'Incomplete Google profile from Firebase' });

  // ── Find or create user ────────────────────────────────────────────────────
  let user = db.prepare('SELECT * FROM users WHERE google_id = ? OR email = ?').get(googleId, email);

  if (user) {
    // Keep google_id and picture up-to-date
    db.prepare('UPDATE users SET google_id = ?, google_picture = ? WHERE id = ?')
      .run(googleId, picture || user.google_picture, user.id);

    // Role guard
    if (loginType === 'student' && user.role !== 'student')
      return res.status(403).json({ error: 'This Google account is registered as Staff. Use the Staff tab.' });
    if (loginType === 'staff' && user.role === 'student')
      return res.status(403).json({ error: 'This Google account is registered as a Student. Use the Student tab.' });

    const student = user.role === 'student'
      ? db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id)
      : null;

    const token = jwt.sign(
      { id: user.id, role: user.role, name: user.name, email: user.email },
      JWT_SECRET, { expiresIn: '8h' }
    );
    return res.json({
      token,
      user: { ...user, google_picture: picture || user.google_picture },
      student,
      isNew: false,
    });
  }

  // ── Brand-new Google user ─────────────────────────────────────────────────
  const role   = loginType === 'student' ? 'student' : 'staff';
  const newId  = uuidv4();
  const uname  = email.split('@')[0] + '_' + newId.slice(0, 4);

  db.prepare(`
    INSERT INTO users (id, username, role, name, email, google_id, google_picture, profile_complete)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0)
  `).run(newId, uname, role, name || email.split('@')[0], email, googleId, picture || '');

  const newUser = db.prepare('SELECT * FROM users WHERE id = ?').get(newId);
  const token   = jwt.sign(
    { id: newId, role, name: newUser.name, email },
    JWT_SECRET, { expiresIn: '8h' }
  );

  return res.json({
    token,
    user: newUser,
    student: null,
    isNew: true,   // → frontend will show the profile-completion form
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// POST /api/auth/login  — classic username/password (staff & student)
// ══════════════════════════════════════════════════════════════════════════════
router.post('/login', (req, res) => {
  const { username, password, loginType } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username and password required' });

  const user = db.prepare('SELECT * FROM users WHERE username = ? OR email = ?').get(username, username);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });

  if (loginType === 'student' && user.role !== 'student')
    return res.status(403).json({ error: 'Please use the Staff tab for this account' });
  if (loginType === 'staff'   && user.role === 'student')
    return res.status(403).json({ error: 'Please use the Student tab for this account' });

  if (!user.password)
    return res.status(401).json({ error: 'This account uses Google Sign-In. Please use that instead.' });

  if (!bcrypt.compareSync(password, user.password))
    return res.status(401).json({ error: 'Invalid credentials' });

  const student = user.role === 'student'
    ? db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id)
    : null;

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role, name: user.name, email: user.email },
    JWT_SECRET, { expiresIn: '8h' }
  );
  res.json({
    token,
    user: { id: user.id, username: user.username, role: user.role, name: user.name,
            email: user.email, department: user.department, designation: user.designation,
            google_picture: user.google_picture, profile_complete: user.profile_complete },
    student,
  });
});

// ══════════════════════════════════════════════════════════════════════════════
// POST /api/auth/complete-profile  — called after new Google sign-up
// ══════════════════════════════════════════════════════════════════════════════
router.post('/complete-profile', authMiddleware, (req, res) => {
  const { department, phone, designation, year, semester, student_id, gender, dob } = req.body;

  db.prepare('UPDATE users SET department = ?, phone = ?, designation = ?, profile_complete = 1 WHERE id = ?')
    .run(department || '', phone || '', designation || '', req.user.id);

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);

  let student = null;
  if (user.role === 'student') {
    const existing = db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id);
    if (existing) {
      student = existing;
    } else {
      const autoId = student_id || ('STU' + Date.now().toString().slice(-6));
      const sid    = db.prepare('SELECT id FROM students WHERE student_id = ?').get(autoId)
                     ? 'STU' + Date.now().toString().slice(-6)   // avoid collision
                     : autoId;
      db.prepare(`
        INSERT INTO students (id, student_id, user_id, name, email, department, year, semester, gender, dob, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
      `).run(uuidv4(), sid, user.id, user.name, user.email,
             department || '', year || 1, semester || 1, gender || '', dob || '');
      student = db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id);
    }
  }

  res.json({ message: 'Profile complete', user, student });
});

// ══════════════════════════════════════════════════════════════════════════════
// GET /api/auth/me
// ══════════════════════════════════════════════════════════════════════════════
router.get('/me', authMiddleware, (req, res) => {
  const user = db.prepare(
    'SELECT id,username,role,name,email,department,designation,phone,google_picture,profile_complete,created_at FROM users WHERE id = ?'
  ).get(req.user.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  const student = user.role === 'student'
    ? db.prepare('SELECT * FROM students WHERE user_id = ?').get(user.id)
    : null;
  res.json({ user, student });
});

module.exports = router;
