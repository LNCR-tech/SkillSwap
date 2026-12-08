const bcrypt = require('bcryptjs');
const { pool, transaction } = require('../src/models/db.cjs');

const ACCOUNTS = [
  {
    fullName: 'Alex Rivera',
    email: 'admin@skillswap.test',
    password: 'AdminPass123!',
    role: 'admin',
  },
  {
    fullName: 'Maya Lin',
    email: 'moderator@skillswap.test',
    password: 'ModPass123!',
    role: 'moderator',
  },
  {
    fullName: 'Liam Santos',
    email: 'student1@skillswap.test',
    password: 'StudentPass123!',
    role: 'student',
    profile: { course: 'BS Computer Science', yearLevel: 2, bio: 'Python and web dev enthusiast looking to practice UI design.' },
    skills: [
      { title: 'Python & Flask Backend Basics', category: 'Programming', type: 'offer', description: 'Hands-on help with Python scripts, REST APIs, and debugging beginner projects.' },
      { title: 'Figma Wireframing Basics', category: 'Design', type: 'request', description: 'Looking to learn component layouts, auto-layout, and clean UI wireframing in Figma.' },
    ],
  },
  {
    fullName: 'Sofia Reyes',
    email: 'student2@skillswap.test',
    password: 'StudentPass123!',
    role: 'student',
    profile: { course: 'BS Information Technology', yearLevel: 3, bio: 'Frontend developer learning PostgreSQL and backend APIs.' },
    skills: [
      { title: 'HTML, CSS & Responsive Web UI', category: 'Programming', type: 'offer', description: 'Learn flexbox, CSS grid, and modern responsive layouts for class web projects.' },
      { title: 'PostgreSQL Query & Schema Design', category: 'Programming', type: 'request', description: 'Want help writing joins, indexes, and normalizing relational database tables.' },
    ],
  },
  {
    fullName: 'Noah Cruz',
    email: 'student3@skillswap.test',
    password: 'StudentPass123!',
    role: 'student',
    profile: { course: 'BS Computer Engineering', yearLevel: 4, bio: 'Embedded systems, Arduino, and digital logic tutor.' },
    skills: [
      { title: 'Arduino & Sensor Prototyping', category: 'Engineering', type: 'offer', description: 'Step-by-step guidance on wiring breadboards, sensors, and C++ microcontroller sketches.' },
      { title: 'Technical Project Pitching', category: 'Communication', type: 'request', description: 'Looking for feedback on structuring clear 5-minute engineering demo presentations.' },
    ],
  },
  {
    fullName: 'Chloe Mendoza',
    email: 'student4@skillswap.test',
    password: 'StudentPass123!',
    role: 'student',
    profile: { course: 'BA Multimedia Arts', yearLevel: 2, bio: 'Graphic design, Figma prototyping, and video editing.' },
    skills: [
      { title: 'Figma UI Prototyping & Design Systems', category: 'Design', type: 'offer', description: 'Create interactive prototypes, style guides, and clean mobile-first interfaces.' },
      { title: 'Short-Form Video Editing & Motion', category: 'Multimedia', type: 'offer', description: 'Cut clean campus reels, add captions, and balance audio using Premiere or CapCut.' },
    ],
  },
  {
    fullName: 'Ethan Villanueva',
    email: 'student5@skillswap.test',
    password: 'StudentPass123!',
    role: 'student',
    profile: { course: 'BS Mathematics', yearLevel: 3, bio: 'Calculus, linear algebra, and statistics study partner.' },
    skills: [
      { title: 'Calculus & Linear Algebra Tutoring', category: 'Mathematics', type: 'offer', description: 'Walk through derivatives, integrals, matrices, and problem sets step by step.' },
      { title: 'Python Data Analysis with Pandas', category: 'Programming', type: 'request', description: 'Want to apply Python notebooks to clean datasets and plot math models.' },
    ],
  },
  {
    fullName: 'Mia Bautista',
    email: 'student6@skillswap.test',
    password: 'StudentPass123!',
    role: 'student',
    profile: { course: 'BA Communication', yearLevel: 1, bio: 'Public speaking, technical writing, and presentation coaching.' },
    skills: [
      { title: 'Public Speaking & Slide Storytelling', category: 'Communication', type: 'offer', description: 'Practice speech delivery, pacing, and organizing persuasive slides for class defenses.' },
      { title: 'Podcast Audio Recording & Cleanup', category: 'Multimedia', type: 'request', description: 'Looking to learn mic setup, noise reduction, and basic audio mixing.' },
    ],
  },
  {
    fullName: 'Lucas Garcia',
    email: 'student7@skillswap.test',
    password: 'StudentPass123!',
    role: 'student',
    profile: { course: 'BS Civil Engineering', yearLevel: 4, bio: 'CAD modeling, structural basics, and engineering math.' },
    skills: [
      { title: 'AutoCAD 2D Drafting Fundamentals', category: 'Engineering', type: 'offer', description: 'Learn layers, dimensioning, and clean floor plan layouts for engineering plates.' },
      { title: 'Engineering Probability & Statistics', category: 'Mathematics', type: 'request', description: 'Need practice with hypothesis testing, distributions, and applied stats problems.' },
    ],
  },
  {
    fullName: 'Aria Tan',
    email: 'student8@skillswap.test',
    password: 'StudentPass123!',
    role: 'student',
    profile: { course: 'BS Data Science', yearLevel: 3, bio: 'Data visualization, SQL queries, and machine learning fundamentals.' },
    skills: [
      { title: 'Applied Statistics & SQL Analytics', category: 'Mathematics', type: 'offer', description: 'Explore summary metrics, regression basics, and analytical SQL queries on real datasets.' },
      { title: 'Data Visualization & Infographic Design', category: 'Design', type: 'request', description: 'Want to turn charts and findings into clear, visually balanced infographics.' },
    ],
  },
  {
    fullName: 'Gabriel Aquino',
    email: 'student9@skillswap.test',
    password: 'StudentPass123!',
    role: 'student',
    profile: { course: 'BS Electrical Engineering', yearLevel: 2, bio: 'Circuit analysis, MATLAB, and physics problem solving.' },
    skills: [
      { title: 'DC/AC Circuit Analysis & MATLAB', category: 'Engineering', type: 'offer', description: 'Review KVL/KCL, nodal analysis, and basic MATLAB scripts for lab simulations.' },
      { title: 'Git & GitHub Team Workflow', category: 'Programming', type: 'request', description: 'Looking to learn branching, pull requests, and resolving merge conflicts cleanly.' },
    ],
  },
  {
    fullName: 'Hannah Navarro',
    email: 'student10@skillswap.test',
    password: 'StudentPass123!',
    role: 'student',
    profile: { course: 'BS Software Engineering', yearLevel: 1, bio: 'JavaScript beginner eager to trade note-taking and study skills.' },
    skills: [
      { title: 'Structured Note-Taking & Study Guides', category: 'Communication', type: 'offer', description: 'Share Notion templates, Cornell notes, and exam review workflows for technical courses.' },
      { title: 'JavaScript DOM & Fetch API Basics', category: 'Programming', type: 'request', description: 'Need help understanding async/await, event listeners, and connecting frontends to APIs.' },
    ],
  },
];

const CIRCLES = [
  {
    title: 'Full-Stack Web Study Circle',
    category: 'Programming',
    hostEmail: 'student1@skillswap.test',
    capacity: 6,
    description: 'Weekly build-along for HTML, CSS, JavaScript, and PostgreSQL REST APIs.',
    memberEmails: ['student2@skillswap.test', 'student10@skillswap.test'],
  },
  {
    title: 'UI/UX & Campus Media Lab',
    category: 'Design',
    hostEmail: 'student4@skillswap.test',
    capacity: 5,
    description: 'Peer critiques on Figma prototypes, typography, and short-form video edits.',
    memberEmails: ['student6@skillswap.test', 'student8@skillswap.test'],
  },
];

async function main() {
  const hashedByPassword = new Map();
  for (const account of ACCOUNTS) {
    if (!hashedByPassword.has(account.password)) {
      hashedByPassword.set(account.password, await bcrypt.hash(account.password, 12));
    }
  }

  const seeded = await transaction(async client => {
    const categoryRows = (await client.query(
      'SELECT category_id, category_name FROM skillswap_schema.categories'
    )).rows;
    const categoryMap = new Map(categoryRows.map(row => [row.category_name, row.category_id]));

    const results = [];
    for (const account of ACCOUNTS) {
      const hash = hashedByPassword.get(account.password);
      const user = (await client.query(
        `INSERT INTO skillswap_schema.app_users (full_name, email, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, TRUE)
         ON CONFLICT (email) DO UPDATE
         SET full_name = EXCLUDED.full_name,
             password_hash = EXCLUDED.password_hash,
             role = EXCLUDED.role,
             is_active = TRUE
         RETURNING user_id, full_name, email, role`,
        [account.fullName, account.email.toLowerCase(), hash, account.role]
      )).rows[0];

      if (account.role === 'student' && account.profile) {
        await client.query(
          `INSERT INTO skillswap_schema.student_profiles (user_id, course, year_level, bio)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (user_id) DO UPDATE
           SET course = EXCLUDED.course,
               year_level = EXCLUDED.year_level,
               bio = EXCLUDED.bio`,
          [user.user_id, account.profile.course, account.profile.yearLevel, account.profile.bio]
        );
      }

      const seededSkills = [];
      for (const skill of account.skills || []) {
        const categoryId = categoryMap.get(skill.category);
        if (!categoryId) {
          throw new Error(`Category not found: ${skill.category}`);
        }
        const existing = (await client.query(
          `SELECT skill_id FROM skillswap_schema.skill_posts
           WHERE user_id = $1 AND title = $2 AND status <> 'archived'
           LIMIT 1`,
          [user.user_id, skill.title]
        )).rows[0];

        if (existing) {
          await client.query(
            `UPDATE skillswap_schema.skill_posts
             SET category_id = $1, description = $2, post_type = $3, status = 'active'
             WHERE skill_id = $4`,
            [categoryId, skill.description, skill.type, existing.skill_id]
          );
        } else {
          await client.query(
            `INSERT INTO skillswap_schema.skill_posts (user_id, category_id, title, description, post_type, status)
             VALUES ($1, $2, $3, $4, $5, 'active')`,
            [user.user_id, categoryId, skill.title, skill.description, skill.type]
          );
        }
        seededSkills.push(`${skill.type}:${skill.category}:${skill.title}`);
      }

      results.push({ ...user, password: account.password, skillCount: seededSkills.length });
    }

    const userIdByEmail = new Map(results.map(row => [row.email, row.user_id]));
    const seededCircles = [];

    for (const circle of CIRCLES) {
      const hostId = userIdByEmail.get(circle.hostEmail.toLowerCase());
      const categoryId = categoryMap.get(circle.category);
      if (!hostId || !categoryId) {
        throw new Error(`Missing host or category for circle: ${circle.title}`);
      }

      let group = (await client.query(
        `SELECT group_id FROM skillswap_schema.study_groups
         WHERE host_id = $1 AND title = $2 AND status <> 'archived'
         LIMIT 1`,
        [hostId, circle.title]
      )).rows[0];

      if (group) {
        await client.query(
          `UPDATE skillswap_schema.study_groups
           SET category_id = $1, description = $2, capacity = $3, status = 'open'
           WHERE group_id = $4`,
          [categoryId, circle.description, circle.capacity, group.group_id]
        );
      } else {
        group = (await client.query(
          `INSERT INTO skillswap_schema.study_groups (host_id, category_id, title, description, capacity, status)
           VALUES ($1, $2, $3, $4, $5, 'open')
           RETURNING group_id`,
          [hostId, categoryId, circle.title, circle.description, circle.capacity]
        )).rows[0];
      }

      await client.query(
        `INSERT INTO skillswap_schema.group_members (group_id, user_id, member_role, status)
         VALUES ($1, $2, 'host', 'active')
         ON CONFLICT (group_id, user_id) DO NOTHING`,
        [group.group_id, hostId]
      );

      for (const memberEmail of circle.memberEmails) {
        const memberId = userIdByEmail.get(memberEmail.toLowerCase());
        if (memberId && memberId !== hostId) {
          await client.query(
            `INSERT INTO skillswap_schema.group_members (group_id, user_id, member_role, status)
             VALUES ($1, $2, 'member', 'active')
             ON CONFLICT (group_id, user_id) DO NOTHING`,
            [group.group_id, memberId]
          );
        }
      }

      seededCircles.push({ groupId: group.group_id, title: circle.title, category: circle.category, capacity: circle.capacity });
    }

    return { accounts: results, circles: seededCircles };
  });

  console.log(`Seeded ${seeded.accounts.length} test accounts:`);
  for (const row of seeded.accounts) {
    console.log(`- [${row.role}] ${row.full_name} | ${row.email} | ${row.password} (user_id=${row.user_id}, skills=${row.skillCount})`);
  }
  console.log(`Seeded ${seeded.circles.length} study circles:`);
  for (const circle of seeded.circles) {
    console.log(`- [group_id=${circle.groupId}] ${circle.title} (${circle.category}, capacity=${circle.capacity})`);
  }
}

main()
  .catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
