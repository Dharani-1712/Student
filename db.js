const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'sis.db'));
db.pragma('journal_mode = WAL');

function initDB() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE,
      password TEXT,
      role TEXT NOT NULL DEFAULT 'staff',
      name TEXT NOT NULL,
      email TEXT UNIQUE,
      google_id TEXT UNIQUE,
      google_picture TEXT,
      profile_complete INTEGER DEFAULT 1,
      department TEXT,
      designation TEXT,
      phone TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      student_id TEXT UNIQUE NOT NULL,
      user_id TEXT,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT,
      dob TEXT,
      gender TEXT,
      department TEXT NOT NULL,
      year INTEGER NOT NULL,
      semester INTEGER,
      address TEXT,
      guardian_name TEXT,
      guardian_phone TEXT,
      photo TEXT,
      status TEXT DEFAULT 'active',
      enrolled_at TEXT DEFAULT CURRENT_TIMESTAMP,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS courses (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      department TEXT NOT NULL,
      credits INTEGER DEFAULT 3,
      year INTEGER,
      semester INTEGER,
      instructor TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      course_id TEXT NOT NULL,
      date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'present',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(student_id, course_id, date)
    );

    CREATE TABLE IF NOT EXISTS grades (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL,
      course_id TEXT NOT NULL,
      internal INTEGER DEFAULT 0,
      midterm INTEGER DEFAULT 0,
      final INTEGER DEFAULT 0,
      total REAL DEFAULT 0,
      grade TEXT,
      semester TEXT,
      academic_year TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(student_id, course_id, semester, academic_year)
    );
  `);

  // Migrations for existing DBs
  const migrations = [
    'ALTER TABLE users ADD COLUMN google_id TEXT',
    'ALTER TABLE users ADD COLUMN google_picture TEXT',
    'ALTER TABLE users ADD COLUMN profile_complete INTEGER DEFAULT 1',
    'ALTER TABLE users ADD COLUMN department TEXT',
    'ALTER TABLE users ADD COLUMN designation TEXT',
    'ALTER TABLE users ADD COLUMN phone TEXT',
    'ALTER TABLE students ADD COLUMN user_id TEXT',
  ];
  for (const m of migrations) { try { db.exec(m); } catch(e) {} }

  const { v4: uuidv4 } = require('uuid');
  const bcrypt = require('bcryptjs');

  // Seed staff accounts
  const staffSeeds = [
    { username:'admin', password:'admin123', role:'admin', name:'System Administrator', email:'admin@university.edu', designation:'Administrator', department:'Administration' },
    { username:'staff1', password:'staff123', role:'staff', name:'Dr. Ramesh Kumar', email:'ramesh@university.edu', designation:'Professor', department:'Computer Science' },
    { username:'staff2', password:'staff123', role:'staff', name:'Prof. Anitha Rao', email:'anitha@university.edu', designation:'Associate Professor', department:'Electronics' },
  ];
  for (const s of staffSeeds) {
    if (!db.prepare('SELECT id FROM users WHERE username = ?').get(s.username)) {
      db.prepare('INSERT INTO users (id,username,password,role,name,email,designation,department,profile_complete) VALUES (?,?,?,?,?,?,?,?,1)')
        .run(uuidv4(), s.username, bcrypt.hashSync(s.password,10), s.role, s.name, s.email, s.designation, s.department);
    }
  }

  // Seed courses
  const courseSeeds = [
    { code:'CS101', name:'Introduction to Programming', dept:'Computer Science', credits:4, year:1, sem:1 },
    { code:'CS201', name:'Data Structures', dept:'Computer Science', credits:3, year:2, sem:1 },
    { code:'CS301', name:'Database Systems', dept:'Computer Science', credits:3, year:3, sem:1 },
    { code:'EC101', name:'Circuit Theory', dept:'Electronics', credits:4, year:1, sem:1 },
    { code:'ME101', name:'Engineering Mechanics', dept:'Mechanical', credits:3, year:1, sem:1 },
    { code:'BA101', name:'Business Fundamentals', dept:'Business', credits:3, year:1, sem:1 },
  ];
  for (const c of courseSeeds) {
    if (!db.prepare('SELECT id FROM courses WHERE code = ?').get(c.code))
      db.prepare('INSERT INTO courses (id,code,name,department,credits,year,semester,instructor) VALUES (?,?,?,?,?,?,?,?)')
        .run(uuidv4(), c.code, c.name, c.dept, c.credits, c.year, c.sem, 'TBD');
  }

  // Seed student accounts
  const studentSeeds = [
    { sid:'CS2021001', name:'Arun Kumar', email:'arun@student.edu', dept:'Computer Science', year:3, gender:'Male' },
    { sid:'CS2021002', name:'Priya Sharma', email:'priya@student.edu', dept:'Computer Science', year:3, gender:'Female' },
    { sid:'EC2022001', name:'Rahul Verma', email:'rahul@student.edu', dept:'Electronics', year:2, gender:'Male' },
    { sid:'ME2023001', name:'Sneha Patel', email:'sneha@student.edu', dept:'Mechanical', year:1, gender:'Female' },
    { sid:'BA2021001', name:'Karthik Raj', email:'karthik@student.edu', dept:'Business', year:3, gender:'Male' },
  ];
  for (const s of studentSeeds) {
    if (!db.prepare('SELECT id FROM students WHERE student_id = ?').get(s.sid)) {
      let user = db.prepare('SELECT id FROM users WHERE email = ?').get(s.email);
      if (!user) {
        const uid = uuidv4();
        db.prepare('INSERT INTO users (id,username,password,role,name,email,department,profile_complete) VALUES (?,?,?,?,?,?,?,1)')
          .run(uid, s.sid, bcrypt.hashSync('student123',10), 'student', s.name, s.email, s.dept);
        user = { id: uid };
      }
      db.prepare('INSERT INTO students (id,student_id,user_id,name,email,department,year,gender,status) VALUES (?,?,?,?,?,?,?,?,?)')
        .run(uuidv4(), s.sid, user.id, s.name, s.email, s.dept, s.year, s.gender, 'active');
    }
  }

  console.log('✅ Database initialized');
}

module.exports = { db, initDB };
