
// ========================== ELEMENT REFERENCES ==========================
const API_BASE = "https://harshita-educonnect.onrender.com";

// Helper to call backend with Authorization header when token exists
async function apiFetch(path, options = {}) {
  const token = localStorage.getItem("accessToken");
  const headers = Object.assign({}, options.headers || {});

  if (options.body && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  if (token) headers["Authorization"] = "Bearer " + token;

  const res = await fetch(API_BASE + path, Object.assign({}, options, { headers }));

  // attempt to parse json, but return raw text on failure
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : {}; } catch (e) { data = text; }

  if (!res.ok) {
    const err = (data && data.message) ? data : { message: res.statusText || 'Request failed', status: res.status };
    throw err;
  }

  return data;
}

// Render marks data returned from backend into page/chart if possible
function renderMarks(data) {
  // support either [{subject, marks}] or [{name, marks}]
  if (!Array.isArray(data)) return;

  // fill table if present
  const marksTable = document.getElementById("marksTable");
  if (marksTable) {
    // try subject first
    if (data.length > 0 && data[0].subject) {
      marksTable.innerHTML = data.map(m => `<tr><td>${m.subject}</td><td>${m.marks}</td></tr>`).join("");
    } else if (data.length > 0 && data[0].name) {
      marksTable.innerHTML = data.map(m => `<tr><td>${m.name}</td><td>${m.marks}</td></tr>`).join("");
    }
  }

  // create chart if marksChart exists
  const marksChartEl = document.getElementById("marksChart");
  if (marksChartEl && data.length) {
    const labels = data.map(d => d.subject || d.name || 'Item');
    const values = data.map(d => Number(d.marks) || 0);
    try {
      if (marksChartEl._chartInstance) marksChartEl._chartInstance.destroy();
    } catch (e) {}
    const ctx = marksChartEl.getContext('2d');
    const chart = new Chart(ctx, {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Marks', data: values, backgroundColor: '#2563eb' }] },
      options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } } }
    });
    marksChartEl._chartInstance = chart;
  }
}

const loginPage = document.getElementById("loginPage");
const studentDashboard = document.getElementById("studentDashboard");
const teacherDashboard = document.getElementById("teacherDashboard");

const loginChoice = document.getElementById("loginChoice");
const studentForm = document.getElementById("studentForm");
const teacherForm = document.getElementById("teacherForm");
const studentError = document.getElementById("studentError");
const teacherError = document.getElementById("teacherError");

// ========================== LOGIN FLOW ==========================
function showLogin(type) {
  loginChoice.classList.add("hidden");
  if (type === "student") studentForm.classList.remove("hidden");
  else teacherForm.classList.remove("hidden");
}

function backToChoice() {
  studentForm.classList.add("hidden");
  teacherForm.classList.add("hidden");
  loginChoice.classList.remove("hidden");
  studentError.classList.add("hidden");
  teacherError.classList.add("hidden");
}

function backToLogin() {
  studentDashboard.classList.add("hidden");
  teacherDashboard.classList.add("hidden");
  loginPage.classList.remove("hidden");
  backToChoice();
}

// ========================== STUDENT LOGIN VALIDATION ==========================
// ========================== STUDENT LOGIN ==========================
studentForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("studentUser").value.trim();
  const password = document.getElementById("studentPass").value.trim();

  try {
    const payload = { email, password };
    const data = await apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) });

    // normalize token + user from common response shapes
    const token = data?.data?.accessToken || data?.data?.token || data?.accessToken || data?.token || data?.authToken;
    const user = data?.data?.user || data?.user || data?.data || null;

    if (!token || !user) {
      console.error('Unexpected login response', data);
      studentError.textContent = (data && data.message) ? data.message : 'Login failed (unexpected server response)';
      studentError.classList.remove('hidden');
      return;
    }

    if (user.role !== 'student') {
      studentError.textContent = 'Not a student account';
      studentError.classList.remove('hidden');
      return;
    }

    localStorage.setItem('accessToken', token);
    localStorage.setItem('userRole', 'student');
    try { localStorage.setItem('loggedinName', user.name || user.email || 'Student'); } catch (e) {}

    loginPage.classList.add('hidden');
    studentDashboard.classList.remove('hidden');
    displayName();
    loadStudentData();
    showStudentAnnouncement();

  } catch (err) {
    console.error('Login error', err);
    studentError.textContent = err && err.message ? err.message : 'Server error';
    studentError.classList.remove('hidden');
  }
});


// ========================== TEACHER LOGIN VALIDATION ==========================
// ========================== TEACHER LOGIN ==========================
teacherForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const email = document.getElementById("teacherUser").value.trim();
  const password = document.getElementById("teacherPass").value.trim();

  try {
    const payload = { email, password };
    const data = await apiFetch('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) });

    const token = data?.data?.accessToken || data?.data?.token || data?.accessToken || data?.token || data?.authToken;
    const user = data?.data?.user || data?.user || data?.data || null;

    if (!token || !user) {
      console.error('Unexpected login response', data);
      teacherError.textContent = (data && data.message) ? data.message : 'Login failed (unexpected server response)';
      teacherError.classList.remove('hidden');
      return;
    }

    if (user.role !== 'teacher') {
      teacherError.textContent = 'Not a teacher account';
      teacherError.classList.remove('hidden');
      return;
    }

    localStorage.setItem('accessToken', token);
    localStorage.setItem('userRole', 'teacher');
    try { localStorage.setItem('loggedinName', user.name || user.email || 'Teacher'); } catch (e) {}

    loginPage.classList.add('hidden');
    teacherDashboard.classList.remove('hidden');
    displayName();
    loadTeacherData();

  } catch (err) {
    console.error('Teacher login error', err);
    teacherError.textContent = err && err.message ? err.message : 'Server error';
    teacherError.classList.remove('hidden');
  }
});

function displayName() {
  const name = localStorage.getItem("loggedinName") || "User";

  const studentEl = document.getElementById("studentName");
  if (studentEl) studentEl.textContent = name;

  const teacherEl = document.getElementById("teacherName");
  if (teacherEl) teacherEl.textContent = name;

  const teacherWelcomeEl = document.getElementById("teacherWelcomeName");
  if (teacherWelcomeEl) teacherWelcomeEl.textContent = name;
}

// ========================== STUDENT DASHBOARD TABS ==========================
const tabButtons = document.querySelectorAll(".tab-btn");
const tabContents = document.querySelectorAll(".tab-content");

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const tab = btn.getAttribute("data-tab");

    tabButtons.forEach((b) => b.classList.remove("active-tab"));
    btn.classList.add("active-tab");

    tabContents.forEach((section) => {
      section.classList.add("hidden");
      if (section.id === tab) section.classList.remove("hidden");
    });

    // ✅ ADD THIS BLOCK
    if (tab === "feedback") {
      openStudentFeedback();
    }
  });
});

// ==========================
/* ========================== LOAD STUDENT DATA ========================== */
function loadStudentData() {
  const marksData = [
    { subject: "Web Development", marks: 88 },
    { subject: "DBMS", marks: 79 },
    { subject: "Data Structures", marks: 92 },
    { subject: "OOP", marks: 84 },
  ];

  const marksTable = document.getElementById("marksTable");
  marksTable.innerHTML = marksData
    .map((m) => `<tr><td>${m.subject}</td><td>${m.marks}</td></tr>`)
    .join("");

  const attendanceData = [
    { subject: "Web Development", percent: 96 },
    { subject: "DBMS", percent: 90 },
    { subject: "Data Structures", percent: 72 },
    { subject: "OOP", percent: 68 },
  ];

  const attendanceTable = document.getElementById("attendanceTable");
  attendanceTable.innerHTML = attendanceData
    .map(
      (a) => `
        <tr>
          <td>${a.subject}</td>
          <td class="${a.percent < 75 ? "low-attendance" : ""}">
            ${a.percent}%
          </td>
        </tr>`
    )
    .join("");

  const leaderboardList = document.getElementById("leaderboardList");
  const leaders = [
    { name: "Aman", score: 95 },
    { name: "Priya", score: 90 },
    { name: "Ravi", score: 88 },
    { name: "Neha", score: 85 },
    { name: "Karan", score: 83 },
  ];

  leaderboardList.innerHTML = leaders
    .map(
      (l, index) => `
      <div class="leader-card">
        <h3>Rank ${index + 1}</h3>
        <p>${l.name} - ${l.score}%</p>
      </div>`
    )
    .join("");

  loadMarksChart(marksData);
  loadAttendanceChart(attendanceData);
}
function loadStudentMarks() {
  apiFetch('/api/student/marks')
    .then(data => {
      renderMarks(data);
    })
    .catch(err => {
      console.error("Error loading marks", err);
    });
}


// ========================== FEEDBACK FUNCTION ==========================
function submitFeedback() {
  const feedbackInput = document.getElementById("feedbackInput");
  const feedbackMsg = document.getElementById("feedbackMsg");

  if (feedbackInput.value.trim() === "") {
    alert("Please enter feedback before submitting!");
    return;
  }

  feedbackMsg.classList.remove("hidden");
  feedbackInput.value = "";

  setTimeout(() => {
    feedbackMsg.classList.add("hidden");
  }, 2000);
}

// ========================== CHARTS ==========================
function loadMarksChart(data) {
  const ctx = document.getElementById("marksChart").getContext("2d");
  new Chart(ctx, {
    type: "bar",
    data: {
      labels: data.map((d) => d.subject),
      datasets: [
        {
          label: "Marks",
          data: data.map((d) => d.marks),
          backgroundColor: "#2563eb",
        },
      ],
    },
    options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } } },
  });
}

function loadAttendanceChart(data) {
  const ctx = document.getElementById("attendanceChart").getContext("2d");
  new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: data.map((d) => d.subject),
      datasets: [
        {
          data: data.map((d) => d.percent),
          backgroundColor: ["#2563eb", "#60a5fa", "#93c5fd", "#bfdbfe"],
        },
      ],
    },
    options: { responsive: true },
  });
}

// ========================== TEACHER DASHBOARD FUNCTIONS ==========================
function loadTeacherData() {
  const subjectEl = document.getElementById("teacherSubject");
  if (subjectEl) {
    subjectEl.textContent = "Web Development";
  }

  const sections = ["A", "B", "C", "D"];
  const sectionList = document.getElementById("sectionList");
  if (!sectionList) return;

  sectionList.innerHTML = sections
    .map(
      (sec) => `
      <div class="leader-card">
        <p>Section ${sec}</p>
        <button class="submit-btn" onclick="openAttendance('${sec}')">
          Take Attendance
        </button>
      </div>
    `
    )
    .join("");
}


// ========== Open Schedule Tab ==========
function openSchedule() {
  const area = document.getElementById("teacherToolArea");
  const grid = document.getElementById("teacherButtonsGrid");

  grid.style.display = "none";
  area.classList.remove("hidden");

  // Teacher's subject and sections (in real app, get from login/backend)
  const teacherSubject = "Web Development";
  const teacherSections = ["A", "B", "C"];
  
  // Schedule mapping: subject -> time slots per day (only one section per time slot)
  const scheduleData = {
    "Web Development": {
      "Monday": { "9-10": ["A"], "10-11": ["B"], "11:15-12:15": ["C"], "1-2": [], "2-3": [] },
      "Tuesday": { "9-10": ["B"], "10-11": ["C"], "11:15-12:15": ["A"], "1-2": [], "2-3": [] },
      "Wednesday": { "9-10": ["C"], "10-11": ["A"], "11:15-12:15": ["B"], "1-2": [], "2-3": [] },
      "Thursday": { "9-10": ["A"], "10-11": ["B"], "11:15-12:15": ["C"], "1-2": [], "2-3": [] },
      "Friday": { "9-10": ["B"], "10-11": ["C"], "11:15-12:15": ["A"], "1-2": [], "2-3": [] }
    }
  };

  const schedule = scheduleData[teacherSubject] || {};
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const timeSlots = ["9-10", "10-11", "11:15-12:15", "1-2", "2-3"];

  let tableRows = days.map(day => {
    let row = `<tr><td>${day}</td>`;
    timeSlots.forEach(slot => {
      const sections = schedule[day] ? (schedule[day][slot] || []) : [];
      row += `<td>${sections.length > 0 ? "Sec: " + sections.join(", ") : "-"}</td>`;
    });
    row += `</tr>`;
    return row;
  }).join("");

  area.innerHTML = `
    <div class="teacher-page">
      <h2>📅 Class Schedule - ${teacherSubject}</h2>
      <p style="margin-bottom:15px;"><strong>Teaching Sections:</strong> ${teacherSections.join(", ")}</p>

      <table class="data-table">
        <thead>
          <tr>
            <th>Day</th>
            <th>9–10</th>
            <th>10–11</th>
            <th>11:15–12:15</th>
            <th>1–2</th>
            <th>2–3</th>
          </tr>
        </thead>
        <tbody>
          ${tableRows}
        </tbody>
      </table>

      <button class="submit-btn mt-4" onclick="closeTeacherTool()">⬅ Back</button>
    </div>
  `;
}

// ========== Take Attendance ==========
function openAttendance(section) {
  const newWin = window.open("", "_blank");
  const students = ["Aman", "Priya", "Ravi", "Neha", "Karan"];

  newWin.document.write(`
    <html>
      <head><title>Attendance - Section ${section}</title></head>
      <body style="font-family: Arial; padding: 20px; background: linear-gradient(135deg, #a8edea, #fed6e3);">
        <div style="background: rgba(255,255,255,0.75); padding:20px; border-radius:12px; box-shadow: 0 6px 18px rgba(0,0,0,0.12);">
          <h2 style="color:#2563eb;">Attendance for Section ${section}</h2>
          <p><b>Date:</b> ${new Date().toLocaleDateString()}</p>
          <table border="1" cellpadding="10" style="border-collapse:collapse; width:80%;">
            <tr><th>Student Name</th><th>Present</th></tr>
            ${students
              .map(
                (s) =>
                  `<tr><td>${s}</td><td><input type='checkbox' id='${s}' value='present'></td></tr>`
              )
              .join("")}
          </table>
          <button onclick="saveAttendance()" style="margin-top:15px; background:#2563eb; color:white; border:none; padding:8px 16px; border-radius:8px;">Save Attendance</button>
          <script>
            function saveAttendance() {
              const present = [];
              const absent = [];
              const students = ${JSON.stringify(students)};
              const date = '${new Date().toLocaleDateString()}';
              const section = '${section}';
              
              students.forEach(s => {
                const isChecked = document.getElementById(s).checked;
                if (isChecked) {
                  present.push(s);
                } else {
                  absent.push(s);
                }
              });

              // Use window.opener to access parent window's localStorage
              const parentStorage = window.opener.localStorage;
              const key = 'attendance_section_' + section;
              const existing = JSON.parse(parentStorage.getItem(key)) || [];
              
              const newRecord = {
                date: date,
                present: present,
                absent: absent
              };
              
              existing.push(newRecord);
              parentStorage.setItem(key, JSON.stringify(existing));

              alert('Attendance saved successfully for Section ' + section + '! (Present: ' + present.length + ', Absent: ' + absent.length + ')');
              window.close();
            }
          </script>
        </div>
      </body>
    </html>
  `);
}

// ========== View Feedback ==========
function openTeacherFeedback() {
  const win = window.open("", "_blank");

  let all = [];
  Object.keys(localStorage).forEach(k => {
    if (k.startsWith("feedback_")) {
      all = all.concat(JSON.parse(localStorage.getItem(k)));
    }
  });

  const options = ["Excellent", "Good", "Average", "Poor"];
  const count = q =>
    options.map(o => all.filter(f => f[q] === o).length);

  const q1 = count("q1");
  const q2 = count("q2");
  const q3 = count("q3");

  win.document.write(`
    <html>
    <head>
      <title>Teacher Feedback Analysis</title>
      <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
    </head>
    <body style="font-family: Arial; padding: 20px;
                 background: linear-gradient(135deg,#a8edea,#fed6e3);">

      <div style="background: rgba(255,255,255,0.85);
                  padding:20px;
                  border-radius:12px;
                  box-shadow:0 6px 18px rgba(0,0,0,0.12);">

        <h2 style="color:#2563eb;">Student Feedback Analysis</h2>

        <canvas id="fbChart" height="300"></canvas>

        <h3>Anonymous Comments</h3>
        <ul>
          ${all
            .filter(f => f.comment)
            .map(f => `<li>${f.comment}</li>`)
            .join("")}
        </ul>
      </div>

      <script>
        const ctx = document.getElementById("fbChart").getContext("2d");
        new Chart(ctx, {
          type: "bar",
          data: {
            labels: ${JSON.stringify(options)},
            datasets: [
              { label: "Teaching Quality", data: ${JSON.stringify(q1)} },
              { label: "Concept Clarity", data: ${JSON.stringify(q2)} },
              { label: "Interaction", data: ${JSON.stringify(q3)} }
            ]
          },
          options: { scales: { y: { beginAtZero: true } } }
        });
      </script>

    </body>
    </html>
  `);
}

// ========================== NEW TEACHER FEATURES ==========================

// 🧾 Enter Marks
function openMarksEntry() {
  const win = window.open("", "_blank");

  const students = ["Aman", "Priya", "Ravi", "Neha", "Karan"];
  const API_URL = "http://localhost:5000/api/student/marks";

  win.document.write(`
    <html>
      <head>
        <title>Enter Marks</title>
      </head>
      <body style="font-family: Arial; background: linear-gradient(135deg, #a8edea, #fed6e3); padding:20px;">
        <div style="background: rgba(255,255,255,0.75); padding:20px; border-radius:12px; box-shadow: 0 6px 18px rgba(0,0,0,0.12);">
          <h2 style="color:#2563eb;">Enter Marks for Web Development</h2>

          <form id="marksForm">
            <table border="1" cellpadding="10" style="border-collapse:collapse; width:80%;">
              <tr>
                <th>Student</th>
                <th>Marks (out of 100)</th>
              </tr>

              ${students.map(s => `
                <tr>
                  <td>${s}</td>
                  <td><input type="number" id="marks_${s}" min="0" max="100" required></td>
                </tr>
              `).join("")}

            </table>

            <button type="submit"
              style="margin-top:15px; background:#2563eb; color:white; padding:8px 16px; border:none; border-radius:8px;">
              Save Marks
            </button>
          </form>

          <script>
            document.getElementById("marksForm").addEventListener("submit", function(e) {
              e.preventDefault();

              const students = ${JSON.stringify(students)};

              const data = students.map(s => ({
                name: s,
                marks: Number(document.getElementById("marks_" + s).value)
              }));

              // include auth token if available
              (function(){
                const payload = { records: data };

                // Prefer using opener.apiFetch (uses same API_BASE and auth)
                if (window.opener && typeof window.opener.apiFetch === 'function') {
                  window.opener.apiFetch('/api/student/marks', { method: 'POST', body: JSON.stringify(payload) })
                    .then(() => { alert('✅ Marks saved successfully!'); window.close(); })
                    .catch(err => {
                      console.error('Save via opener.apiFetch failed', err);
                      alert('❌ Error saving marks to server: ' + (err && err.message ? err.message : 'unknown'));
                    });
                  return;
                }

                // Fallback: attempt direct fetch from popup (may fail due to CORS)
                try {
                  const token = localStorage.getItem('accessToken');
                  const headers = { 'Content-Type': 'application/json' };
                  if (token) headers['Authorization'] = 'Bearer ' + token;

                  fetch("${API_URL}", { method: 'POST', headers, body: JSON.stringify(payload) })
                    .then(res => res.json())
                    .then(() => { alert('✅ Marks saved successfully!'); window.close(); })
                    .catch(err => { console.error('Direct fetch failed', err); alert('❌ Error saving marks (direct): ' + (err && err.message ? err.message : 'unknown')); });
                } catch (e) {
                  console.error('Popup save error', e);
                  alert('❌ Error saving marks: ' + (e && e.message ? e.message : 'unknown'));
                }
              })();
            });
          </script>
        </div>
      </body>
    </html>
  `);
}


// 📊 Result Chart - Distribution of Marks by Section
function openResultChart() {
  const area = document.getElementById("teacherToolArea");
  const grid = document.getElementById("teacherButtonsGrid");

  grid.style.display = "none";
  area.classList.remove("hidden");

  const sections = ["A", "B", "C"];

  // Collect ONLY mark values (numbers) from localStorage by section
  const sectionData = {};
  sections.forEach(sec => sectionData[sec] = []);

  Object.keys(localStorage).forEach(k => {
    if (k.startsWith("marks_")) {
      try {
        const data = JSON.parse(localStorage.getItem(k)) || [];
        data.forEach(d => {
          // Only collect marks that are not absent
          if (!d.absent && d.marks !== null && typeof d.marks === 'number') {
            const section = d.section || (k.includes('section_') ? k.split('section_')[1] : null);
            
            // Ensure section is A, B, or C
            if (section && sections.includes(section)) {
              sectionData[section].push(d.marks);
            }
          }
        });
      } catch (e) {
        console.error('Error parsing marks data:', e);
      }
    }
  });

  // If no data in localStorage, use sample data
  if (Object.values(sectionData).every(arr => arr.length === 0)) {
    sectionData["A"] = [75, 82, 88, 90, 78];
    sectionData["B"] = [65, 72, 80, 85, 70];
    sectionData["C"] = [78, 85, 92, 88, 95];
  }

  area.innerHTML = `
    <div class="teacher-page">
      <h2>📊 View Result Chart</h2>
      
      <div style="text-align:center; margin-bottom:20px;">
        ${sections.map(sec => `
          <button onclick="renderResultChartForSection('${sec}')" 
            style="background:#2563eb; color:white; border:none; padding:12px 24px; margin:0 8px; border-radius:8px; font-weight:600; cursor:pointer; font-size:16px;">
            Section ${sec}
          </button>
        `).join("")}
      </div>

      <div id="resultChartContent" style="margin:20px 0;">
        <!-- Chart and stats will be rendered here -->
      </div>

      <button class="submit-btn mt-4" onclick="closeTeacherTool()">⬅ Back</button>
    </div>
  `;

  // Make section data globally accessible
  window._resultChartData = sectionData;

  // Render first section by default
  window.renderResultChartForSection("A");
}

window.renderResultChartForSection = function(section) {
  const sectionData = window._resultChartData;
  const marks = sectionData[section] || [];
  
  // Define marks ranges
  const ranges = [
    { label: "0–20", min: 0, max: 20 },
    { label: "21–40", min: 21, max: 40 },
    { label: "41–60", min: 41, max: 60 },
    { label: "61–80", min: 61, max: 80 },
    { label: "81–100", min: 81, max: 100 }
  ];

  // Count students in each range
  const counts = ranges.map(r =>
    marks.filter(m => m >= r.min && m <= r.max).length
  );

  // Calculate average marks
  const avgMarks = marks.length > 0 ? (marks.reduce((a,b) => a+b, 0) / marks.length).toFixed(1) : 0;
  const totalStudents = marks.length;
  const maxMarks = marks.length > 0 ? Math.max(...marks) : 0;
  const minMarks = marks.length > 0 ? Math.min(...marks) : 0;

  const content = document.getElementById("resultChartContent");
  content.innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(4,1fr); gap:12px; margin-bottom:20px;">
      <div style="background:#dbeafe; padding:15px; border-radius:8px; text-align:center; border:2px solid #2563eb;">
        <small style="color:#2563eb; font-weight:600;">Total Students</small>
        <p style="font-size:32px; color:#2563eb; margin:8px 0;"><strong>${totalStudents}</strong></p>
      </div>
      <div style="background:#fef3c7; padding:15px; border-radius:8px; text-align:center; border:2px solid #f59e0b;">
        <small style="color:#f59e0b; font-weight:600;">Average Marks</small>
        <p style="font-size:32px; color:#f59e0b; margin:8px 0;"><strong>${avgMarks}</strong></p>
      </div>
      <div style="background:#d1fae5; padding:15px; border-radius:8px; text-align:center; border:2px solid #059669;">
        <small style="color:#059669; font-weight:600;">Highest Marks</small>
        <p style="font-size:32px; color:#059669; margin:8px 0;"><strong>${maxMarks}</strong></p>
      </div>
      <div style="background:#fee2e2; padding:15px; border-radius:8px; text-align:center; border:2px solid #dc2626;">
        <small style="color:#dc2626; font-weight:600;">Lowest Marks</small>
        <p style="font-size:32px; color:#dc2626; margin:8px 0;"><strong>${minMarks}</strong></p>
      </div>
    </div>

    <div style="background:white; padding:20px; border-radius:8px; box-shadow:0 2px 8px rgba(0,0,0,0.1); border-top:4px solid #2563eb;">
      <h3 style="color:#2563eb; margin:0 0 10px 0; font-size:18px;">📊 Section ${section} - Marks vs Count Distribution</h3>
      <p style="color:#666; margin:0 0 15px 0; font-size:14px;"><strong>X-Axis:</strong> Marks Range | <strong>Y-Axis:</strong> Number of Students</p>
      <canvas id="resultChart_${section}" height="80"></canvas>
    </div>

    <div style="margin-top:20px; background:#f0f9ff; padding:15px; border-radius:8px; border-left:4px solid #2563eb;">
      <h4 style="color:#2563eb; margin:0 0 10px 0;">📋 Marks vs Count Breakdown (Section ${section}):</h4>
      <div style="display:grid; grid-template-columns:repeat(5,1fr); gap:10px;">
        ${ranges.map((r, idx) => `
          <div style="background:white; padding:12px; border-radius:6px; text-align:center; border:2px solid #2563eb;">
            <strong style="color:#2563eb; font-size:14px;">${r.label}</strong>
            <p style="font-size:28px; color:#059669; margin:8px 0;"><strong>${counts[idx]}</strong></p>
            <small style="color:#666; font-weight:600;">Students</small>
          </div>
        `).join("")}
      </div>
    </div>
  `;

  // Create chart
  setTimeout(() => {
    const canvas = document.getElementById("resultChart_" + section);
    if (canvas && canvas._chartInstance) {
      canvas._chartInstance.destroy();
    }

    const ctx = canvas.getContext("2d");
    const chart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: ranges.map(r => r.label),
        datasets: [{
          label: "Number of Students",
          data: counts,
          backgroundColor: ["#dc2626", "#f59e0b", "#eab308", "#84cc16", "#22c55e"],
          borderColor: ["#991b1b", "#d97706", "#b45309", "#4d7c0f", "#15803d"],
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        plugins: {
          title: {
            display: true,
            text: "Section " + section + " - Marks vs Count (Number of Students per Marks Range)",
            font: { size: 14, weight: 'bold' }
          },
          legend: {
            display: true,
            labels: {
              font: { size: 14 },
              padding: 15
            }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1
            },
            title: {
              display: true,
              text: "Count of Students",
              font: { size: 12, weight: 'bold' }
            }
          },
          x: {
            title: {
              display: true,
              text: "Marks Range",
              font: { size: 12, weight: 'bold' }
            }
          }
        }
      }
    });
    canvas._chartInstance = chart;
  }, 100);
};

// 📢 Announcements
function openAnnouncements() {
  const win = window.open("", "_blank");
  const savedAnnouncements = JSON.parse(localStorage.getItem("announcements")) || [];

  win.document.write(`
    <html><head><title>Announcements</title></head>
    <body style="font-family: Arial; background: linear-gradient(135deg, #a8edea, #fed6e3); padding:20px;">
      <div style="background: rgba(255,255,255,0.75); padding:20px; border-radius:12px; box-shadow: 0 6px 18px rgba(0,0,0,0.12);">
        <h2 style="color:#2563eb;">Create Announcement</h2>
        <textarea id="announceInput" rows="3" style="width:80%; border:2px solid #2563eb; border-radius:8px; padding:8px;"></textarea><br>
        <button id="postBtn" style="background:#2563eb; color:white; padding:8px 16px; border:none; border-radius:8px; margin-top:10px;">Post Announcement</button>

        <h3 style="margin-top:20px; color:#2563eb;">Previous Announcements</h3>
        <div id="announcementList">${savedAnnouncements.map(a => `<p style='background:#dbeafe; padding:8px; border-radius:6px; margin-bottom:5px;'>${a}</p>`).join("")}</div>

        <script>
          document.getElementById('postBtn').onclick = () => {
            const input = document.getElementById('announceInput').value.trim();
            if(!input) { alert('Please write something!'); return; }

            // Use window.opener.localStorage to save to parent window
            const list = JSON.parse(window.opener.localStorage.getItem('announcements')) || [];
            list.unshift(input);
            window.opener.localStorage.setItem('announcements', JSON.stringify(list));
            alert('📢 Announcement posted!');
            window.close();
          }
        </script>
      </div>
    </body></html>
  `);
}

/* ===========================================================
     ANNOUNCEMENT POPUP — STUDENT SIDE
=========================================================== */

// Load latest announcement when student logs in
function showStudentAnnouncement() {
  const popup = document.getElementById("announcementPopup");
  const text = document.getElementById("announcementText");

  (async () => {
    let announcements = [];
    try {
      const res = await apiFetch('/api/announcements');
      announcements = res?.data || res || [];
    } catch (e) {
      announcements = JSON.parse(localStorage.getItem("announcements")) || [];
    }

    const seen = localStorage.getItem("announcementSeen");
    if (announcements.length === 0) return; // No announcements
    if (seen === announcements[0]) return; // Already seen latest announcement

    text.textContent = announcements[0]; // Show latest announcement
    popup.classList.remove("hidden");    // Display popup
  })();
}

// Mark as seen
function markAnnouncementSeen() {
  (async () => {
    let announcements = [];
    try {
      const res = await apiFetch('/api/announcements');
      announcements = res?.data || res || [];
    } catch (e) {
      announcements = JSON.parse(localStorage.getItem("announcements")) || [];
    }

    if (announcements.length === 0) return;

    const latest = announcements[0];
    try {
      // notify server that announcement was seen (best-effort)
      await apiFetch('/api/announcements/seen', { method: 'POST', body: JSON.stringify({ message: latest }) });
    } catch (e) {
      // fallback: mark locally
      localStorage.setItem("announcementSeen", latest);
    }

    // Hide popup
    document.getElementById("announcementPopup").classList.add("hidden");
  })();
}

// ================== END OF ORIGINAL JS ==================



/* ===================== APPENDED JS — SAME-TAB TEACHER TOOL =====================
   - Does not modify original functions in file; appended after them.
   - Replaces teacher buttons behavior at runtime so UI opens inside same page.
   - Uses different students per section (default names).
   ============================================================================ */

// Default students per section (accessible globally)
const SECTION_STUDENTS = {
  A: ["Aman", "Riya", "Kunal", "Priya", "Arjun"],
  B: ["Mansi", "Rohan", "Aditya", "Shruti", "Viraj"],
  C: ["Kavya", "Manav", "Nitya", "Rishi", "Zara"]
};

(function () {
  // references to elements
  const teacherButtonsGrid = document.getElementById("teacherButtonsGrid");
  const teacherToolArea = document.getElementById("teacherToolArea");

  // keep track of which tool is active: 'attendance' | 'marks' | 'chart' | null
  let activeTool = null;

  // utility to clear tool area
  function clearToolArea() {
    teacherToolArea.innerHTML = "";
  }

  // create section selector UI
  function renderSectionSelector(tool) {
    activeTool = tool;
    clearToolArea();

    // build selector markup
    const selDiv = document.createElement("div");
    selDiv.className = "teacher-tool-card";
    selDiv.style.background = "white";
    selDiv.style.padding = "18px";
    selDiv.style.borderRadius = "10px";
    selDiv.style.boxShadow = "0 6px 20px rgba(0,0,0,0.08)";

    const title = document.createElement("h3");
    title.style.color = "#2563eb";
    title.style.textAlign = "center";
    title.style.marginBottom = "12px";
    title.style.fontSize = "1.25rem";
    title.textContent = tool === "attendance" ? "Take Attendance" : tool === "marks" ? "Enter Marks" : "View Result Chart";

    const info = document.createElement("div");
    info.style.display = "flex";
    info.style.justifyContent = "center";
    info.style.gap = "8px";
    info.style.marginBottom = "14px";

    // create section buttons A, B, C
    ["A", "B", "C"].forEach(s => {
      const b = document.createElement("button");
      b.className = "sec-btn";
      b.textContent = "Section " + s;
      b.dataset.sec = s;
      b.style.background = "#2563eb";
      b.style.color = "#fff";
      b.style.border = "none";
      b.style.padding = "8px 14px";
      b.style.borderRadius = "8px";
      b.style.cursor = "pointer";
      b.style.fontWeight = "700";
      b.addEventListener("click", () => {
        // when section clicked -> render appropriate UI below
        renderToolForSection(tool, s);
      });
      info.appendChild(b);
    });

    // back button
    const backBtn = document.createElement("div");
    backBtn.style.textAlign = "center";
    backBtn.style.marginTop = "12px";
    const back = document.createElement("button");
    back.textContent = "Back to Dashboard";
    back.className = "submit-btn";
    back.style.background = "#ef4444";
    back.style.border = "none";
    back.style.padding = "8px 12px";
    back.style.color = "#fff";
    back.style.borderRadius = "8px";
    back.style.cursor = "pointer";
    back.addEventListener("click", () => {
      closeToolAndShowButtons();
    });
    backBtn.appendChild(back);

    selDiv.appendChild(title);
    selDiv.appendChild(info);

    // placeholder area where content will be injected
    const contentHolder = document.createElement("div");
    contentHolder.id = "teacherToolContent";
    contentHolder.style.marginTop = "10px";

    selDiv.appendChild(contentHolder);
    selDiv.appendChild(backBtn);

    teacherToolArea.appendChild(selDiv);
    teacherToolArea.classList.remove("hidden");
  }

  // render UI for chosen tool + section
  function renderToolForSection(tool, section) {
    const contentHolder = document.getElementById("teacherToolContent");
    if (!contentHolder) return;
    contentHolder.innerHTML = ""; // clear

    const students = SECTION_STUDENTS[section] || [];

    if (tool === "attendance") {

      // ===== Date selector =====
      const dateDiv = document.createElement("div");
      dateDiv.style.marginBottom = "10px";
      dateDiv.innerHTML = `
        <label><b>Select Date:</b></label>
      <input type="date" id="attendanceDate" />
      `;
      contentHolder.appendChild(dateDiv);

      const table = document.createElement("table");
      table.className = "data-table";
      table.style.width = "100%";
      table.innerHTML = `
        <thead><tr><th>Student</th><th>Present</th></tr></thead>
        <tbody>
          ${students.map(s => `<tr><td>${s}</td><td style="text-align:center;"><input type="checkbox" data-name="${s}"></td></tr>`).join("")}
        </tbody>
      `;
      contentHolder.appendChild(table);

      const saveBtn = document.createElement("button");
      saveBtn.className = "submit-btn";
      saveBtn.textContent = "Save Attendance";
      saveBtn.style.marginTop = "12px";
    saveBtn.addEventListener("click", () => {

  // 1️⃣ Date
  const dateInput = document.getElementById("attendanceDate");
  if (!dateInput) {
    alert("Date input not found");
    return;
  }

  const date = dateInput.value;
  if (!date) {
    alert("Please select a date");
    return;
  }

  // 2️⃣ Present students
  const checked = Array.from(
    contentHolder.querySelectorAll('input[type="checkbox"]')
  )
    .filter(c => c.checked)
    .map(c => c.getAttribute("data-name"));

  // Get all students from checkboxes
  const allStudents = Array.from(
    contentHolder.querySelectorAll('input[type="checkbox"]')
  ).map(c => c.getAttribute("data-name"));

  // Calculate absent students
  const absent = allStudents.filter(s => !checked.includes(s));

  // 3️⃣ Save attendance (YOUR CODE)
  const key = "attendance_section_" + section;
  let existing = JSON.parse(localStorage.getItem(key));
  if (!Array.isArray(existing)) existing = [];

  existing.push({ date, present: checked, absent: absent });
  localStorage.setItem(key, JSON.stringify(existing));

  // 4️⃣ Confirm
  alert("Attendance saved for Section " + section + " on " + date + "! (Present: " + checked.length + ", Absent: " + absent.length + ")");
});



      contentHolder.appendChild(saveBtn);
    }


    if (tool === "marks") {

  // ===== Exam Type Selector =====
  const examDiv = document.createElement("div");
  examDiv.style.margin = "10px 0";
  examDiv.innerHTML = `
    <label><b>Exam Type:</b></label>
    <select id="examType">
      <option value="CIE1">CIE 1</option>
      <option value="CIE2">CIE 2</option>
      <option value="CIE3">CIE 3</option>
      <option value="SEE">SEE</option>
    </select>
  `;
  contentHolder.appendChild(examDiv);

  // ===== Marks Table =====
  const table = document.createElement("table");
  table.className = "data-table";
  table.innerHTML = `
    <thead>
      <tr><th>Student</th><th>Marks / Absent</th></tr>
    </thead>
    <tbody>
      ${students.map(s => `
        <tr>
          <td>${s}</td>
          <td>
            <input type="number"
                   min="0"
                   max="100"
                   class="markInput"
                   data-name="${s}"
                   style="width:80px;">
            <label style="margin-left:10px;">
              <input type="checkbox" class="absentChk"> Absent
            </label>
          </td>
        </tr>
      `).join("")}
    </tbody>
  `;
  contentHolder.appendChild(table);

  // ===== Save Marks =====
  const saveBtn = document.createElement("button");
  saveBtn.className = "submit-btn";
  saveBtn.textContent = "Save Marks";
  saveBtn.style.marginTop = "12px";

  saveBtn.onclick = () => {
    const examType = document.getElementById("examType").value;
    const rows = contentHolder.querySelectorAll("tbody tr");

    const payload = Array.from(rows).map(row => {
      const name = row.querySelector(".markInput").dataset.name;
      const marksInput = row.querySelector(".markInput");
      const absent = row.querySelector(".absentChk").checked;

      let marks = null;
      if (!absent) {
        marks = Number(marksInput.value);
        if (isNaN(marks) || marks < 0 || marks > 100) {
          alert("Invalid marks for " + name);
          throw new Error("Invalid marks");
        }
      }

      return { name, examType, marks, absent };
    });

    const key = `marks_${examType}_section_${section}`;
    localStorage.setItem(key, JSON.stringify(payload));
    alert(`Marks saved for ${examType} - Section ${section}`);
  };

  contentHolder.appendChild(saveBtn);
}



    if (tool === "chart") {
      // get stored marks or create sample
      let stored = [];
      try {
        const raw = localStorage.getItem("studentMarks_section_" + section);
        stored = raw ? JSON.parse(raw) : null;
      } catch (err) {
        stored = null;
      }
      if (!stored) {
        // fallback sample marks
        stored = students.map((s, i) => ({ name: s, marks: 70 + (i * 5) }));
      }

      const canvas = document.createElement("canvas");
      canvas.id = "teacherSectionChart";
      canvas.width = 800;
      canvas.height = 300;
      contentHolder.appendChild(canvas);

      setTimeout(() => {
        const ctx = canvas.getContext("2d");
        // destroy existing chart if any reference stored on canvas
        if (canvas._chartInstance) try { canvas._chartInstance.destroy(); } catch (e) {}
        const chart = new Chart(ctx, {
          type: "bar",
          data: {
            labels: stored.map(s => s.name),
            datasets: [{ label: "Marks", data: stored.map(s => s.marks), backgroundColor: "#2563eb" }]
          },
          options: { responsive: true, scales: { y: { beginAtZero: true, max: 100 } } }
        });
        canvas._chartInstance = chart;
      }, 60);
    }
  }

  // hide tool and show original buttons
  function closeToolAndShowButtons() {
    teacherToolArea.classList.add("hidden");
    teacherToolArea.innerHTML = ""; // clear content
    teacherButtonsGrid.style.display = ""; // restore grid display
    activeTool = null;
  }

  // override the original openAttendance / openMarksEntry / openResultChart functions at runtime
  // so when the buttons call these function names they open the inline tool instead of popup/new window.
  function replaceOpeners() {
    // replace global functions (they exist earlier - we override them now)
    window.openAttendance = function () {
      teacherButtonsGrid.style.display = "none";
      renderSectionSelector("attendance");
    };
    window.openMarksEntry = function () {
      teacherButtonsGrid.style.display = "none";
      renderSectionSelector("marks");
    };
    // leave openSchedule/openAnnouncements/openFeedback/openResultChart as they were (unchanged)
  }

  // attach listeners to teacherButtonsGrid as safety if needed (for other calls)
  function attachRuntime() {
    replaceOpeners();
    // also, ensure that if the teacherButtonsGrid is re-rendered (unlikely), we reapply the override
  }

  // run on DOMContentLoaded
  document.addEventListener("DOMContentLoaded", () => {
    attachRuntime();
  });

})();





// ================= VIEW ATTENDANCE (TEACHER) =================
let content = `Attendance Records\n\n`;


// ================= VIEW MARKS (TEACHER) =================
function openMarksView() {
  const area = document.getElementById("teacherToolArea");
  document.getElementById("teacherButtonsGrid").style.display = "none";
  area.classList.remove("hidden");

  let records = [];

  Object.keys(localStorage).forEach(k => {
    if (k.startsWith("marks_")) {
      const parts = k.split("_");
      const examType = parts[1];
      const section = parts[3];
      const data = JSON.parse(localStorage.getItem(k));
      data.forEach(d => records.push({ section, examType, ...d }));
    }
  });

  function render(data) {
    return data.map(r => `
      <tr>
        <td>${r.section}</td>
        <td>${r.examType}</td>
        <td>${r.name}</td>
        <td>${r.absent ? "Absent" : r.marks}</td>
      </tr>
    `).join("");
  }

  area.innerHTML = `
    <div class="teacher-page">
      <h2>Marks Records</h2>

      <label>Section:</label>
      <select id="markSection">
        <option value="">All</option>
        <option>A</option><option>B</option><option>C</option>
      </select>

      <label>Exam:</label>
      <select id="examFilter">
        <option value="">All</option>
        <option value="CIE1">CIE 1</option>
        <option value="CIE2">CIE 2</option>
        <option value="CIE3">CIE 3</option>
        <option value="SEE">SEE</option>
      </select>

      <label>Min Marks:</label>
      <input type="number" id="minMarks" />

      <table class="data-table">
        <thead>
          <tr><th>Section</th><th>Exam</th><th>Student</th><th>Marks</th></tr>
        </thead>
        <tbody id="marksTableView"></tbody>
      </table>

      <button class="submit-btn" onclick="closeTeacherTool()">⬅ Back</button>
    </div>
  `;

  const tbody = document.getElementById("marksTableView");
  tbody.innerHTML = render(records);

  document.getElementById("markSection").onchange = applyFilter;
  document.getElementById("examFilter").onchange = applyFilter;
  document.getElementById("minMarks").oninput = applyFilter;

  function applyFilter() {
    let filtered = records;
    const sec = document.getElementById("markSection").value;
    const exam = document.getElementById("examFilter").value;
    const min = document.getElementById("minMarks").value;

    if (sec) filtered = filtered.filter(r => r.section === sec);
    if (exam) filtered = filtered.filter(r => r.examType === exam);
    if (min) filtered = filtered.filter(r => !r.absent && r.marks >= min);

    tbody.innerHTML = render(filtered);
  }
}


function openMarksDistribution() {
  const area = document.getElementById("teacherToolArea");
  document.getElementById("teacherButtonsGrid").style.display = "none";
  area.classList.remove("hidden");

  let marks = [];

  Object.keys(localStorage).forEach(k => {
    if (k.startsWith("marks_")) {
      const data = JSON.parse(localStorage.getItem(k));
      data.forEach(d => {
        if (!d.absent && d.marks !== null) marks.push(d.marks);
      });
    }
  });

  const ranges = [
    { label: "0–20", min: 0, max: 20 },
    { label: "21–40", min: 21, max: 40 },
    { label: "41–60", min: 41, max: 60 },
    { label: "61–80", min: 61, max: 80 },
    { label: "81–100", min: 81, max: 100 }
  ];

  const counts = ranges.map(r =>
    marks.filter(m => m >= r.min && m <= r.max).length
  );

  area.innerHTML = `
    <div class="teacher-page">
      <h2>Marks Distribution</h2>
      <canvas id="distChart" height="300"></canvas>
      <button class="submit-btn" onclick="closeTeacherTool()">⬅ Back</button>
    </div>
  `;

  new Chart(document.getElementById("distChart"), {
    type: "bar",
    data: {
      labels: ranges.map(r => r.label),
      datasets: [{
        label: "Students",
        data: counts,
        backgroundColor: "#2563eb"
      }]
    },
    options: { scales: { y: { beginAtZero: true } } }
  });
}



function openStudentFeedback() {
  const area = document.getElementById("studentToolArea");

  area.innerHTML = `
    <div class="student-page max-w-2xl bg-white/70 p-6 rounded-xl shadow-md">
      <h2 class="text-2xl font-bold mb-6 text-blue-600">Subject Feedback</h2>

      <div class="space-y-5">

        <div>
          <label class="block font-semibold mb-1">
            Select Subject
          </label>
          <select id="subject" class="w-full p-2 rounded border">
            <option value="">-- Choose Subject --</option>
            <option value="Web Development">Web Development</option>
            <option value="DBMS">DBMS</option>
            <option value="Data Structures">Data Structures</option>
            <option value="OOP">OOP</option>
          </select>
        </div>

        <div>
          <label class="block font-semibold mb-1">
            1. Teaching Quality
          </label>
          <select id="q1" class="w-full p-2 rounded border">
            <option>Excellent</option>
            <option>Good</option>
            <option>Average</option>
            <option>Poor</option>
          </select>
        </div>

        <div>
          <label class="block font-semibold mb-1">
            2. Clarity of Explanation
          </label>
          <select id="q2" class="w-full p-2 rounded border">
            <option>Excellent</option>
            <option>Good</option>
            <option>Average</option>
            <option>Poor</option>
          </select>
        </div>

        <div>
          <label class="block font-semibold mb-1">
            3. Interaction with Students
          </label>
          <select id="q3" class="w-full p-2 rounded border">
            <option>Excellent</option>
            <option>Good</option>
            <option>Average</option>
            <option>Poor</option>
          </select>
        </div>

        <div>
          <label class="block font-semibold mb-1">
            4. Overall Course Experience
          </label>
          <select id="q4" class="w-full p-2 rounded border">
            <option>Excellent</option>
            <option>Good</option>
            <option>Average</option>
            <option>Poor</option>
          </select>
        </div>

        <div>
          <label class="block font-semibold mb-1">
            5. Learning Resources & Materials
          </label>
          <select id="q5" class="w-full p-2 rounded border">
            <option>Excellent</option>
            <option>Good</option>
            <option>Average</option>
            <option>Poor</option>
          </select>
        </div>

        <div>
          <label class="block font-semibold mb-1">
            Additional Comments (optional)
          </label>
          <textarea
            id="comment"
            rows="4"
            class="w-full p-2 rounded border"
            placeholder="Write your comments here"
          ></textarea>
        </div>

        <div class="pt-4">
          <button
            class="submit-btn px-6 py-2 text-lg"
            onclick="submitStudentFeedback()"
          >
            Submit Feedback
          </button>
        </div>

      </div>
    </div>
  `;
}


function submitStudentFeedback() {
  const subject = document.getElementById("subject").value;
  
  if (!subject) {
    alert("Please select a subject first!");
    return;
  }

  const feedback = {
    subject: subject,
    q1: document.getElementById("q1").value,
    q2: document.getElementById("q2").value,
    q3: document.getElementById("q3").value,
    q4: document.getElementById("q4").value,
    q5: document.getElementById("q5").value,
    comment: document.getElementById("comment").value,
    section: "A"  // Get actual section from login in production
  };

  const key = "student_feedback";
  const existing = JSON.parse(localStorage.getItem(key)) || [];
  existing.push(feedback);

  localStorage.setItem(key, JSON.stringify(existing));
  alert("Feedback submitted successfully!");
}

function openFeedback() {
  const area = document.getElementById("teacherToolArea");
  document.getElementById("teacherButtonsGrid").style.display = "none";
  area.classList.remove("hidden");

  const data = JSON.parse(localStorage.getItem("student_feedback")) || [];
  const labels = ["Excellent", "Good", "Average", "Poor"];
  const sections = ["A", "B", "C"];

  function count(question, section = null) {
    const filtered = section ? data.filter(d => d.section === section) : data;
    return labels.map(l => filtered.filter(d => d[question] === l).length);
  }

  const questions = [
    { id: "q1", label: "Teaching Quality" },
    { id: "q2", label: "Clarity of Explanation" },
    { id: "q3", label: "Interaction with Students" },
    { id: "q4", label: "Overall Course Experience" },
    { id: "q5", label: "Learning Resources & Materials" }
  ];

  area.innerHTML = `
    <div class="teacher-page">
      <h2>💬 Student Feedback Analysis</h2>

      <div style="margin-bottom:15px;">
        <label style="margin-right:10px;"><strong>Filter by Section:</strong></label>
        <select id="sectionFilter" style="padding:6px; border:1px solid #2563eb; border-radius:4px;">
          <option value="">All Sections</option>
          ${sections.map(s => `<option value="${s}">Section ${s}</option>`).join("")}
        </select>
      </div>

      <div id="chartsWrapper" style="display:grid; grid-template-columns:1fr 1fr; gap:20px; margin:20px 0;">
        <!-- 5 Question Charts will be rendered here -->
      </div>

      <h3>Student Comments</h3>
      <div id="commentsList" style="max-height:300px; overflow-y:auto;">
        ${data.filter(d => d.comment).length > 0 ? 
          `<ul>${data.filter(d => d.comment).map(d => `<li><strong>[${d.section}]</strong> ${d.comment}</li>`).join("")}</ul>` 
          : "<p>No comments yet.</p>"}
      </div>

      <button class="submit-btn" onclick="closeTeacherTool()">⬅ Back</button>
    </div>
  `;

  function renderFeedback(section = null) {
    const wrapper = document.getElementById("chartsWrapper");
    wrapper.innerHTML = "";

    questions.forEach((q, idx) => {
      const counts = count(q.id, section);
      const total = counts.reduce((a, b) => a + b, 0);

      // Create container for this question
      const container = document.createElement("div");
      container.style.cssText = "background:#f0f9ff; padding:15px; border-radius:8px; border:1px solid #2563eb;";
      container.innerHTML = `
        <h4 style="color:#2563eb; margin-bottom:10px;">${q.label}</h4>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px;">
          <div style="background:#dbeafe; padding:10px; border-radius:4px; text-align:center;">
            <small>Total Responses</small>
            <p style="font-size:24px; color:#2563eb; margin:5px 0;"><strong>${total}</strong></p>
          </div>
          <div style="background:#fef3c7; padding:10px; border-radius:4px; text-align:center;">
            <small>Average Rating</small>
            <p style="font-size:24px; color:#f59e0b; margin:5px 0;"><strong>${total > 0 ? ((counts[0]*4 + counts[1]*3 + counts[2]*2 + counts[3]*1) / total).toFixed(1) : 0}</strong></p>
          </div>
        </div>
        <canvas id="feedbackChart_${q.id}" height="200"></canvas>
      `;
      wrapper.appendChild(container);

      // Create chart
      setTimeout(() => {
        const canvas = document.getElementById("feedbackChart_" + q.id);
        if (canvas) {
          const ctx = canvas.getContext("2d");
          new Chart(ctx, {
            type: "bar",
            data: {
              labels: labels,
              datasets: [{
                label: "Count",
                data: counts,
                backgroundColor: ["#22c55e", "#3b82f6", "#f59e0b", "#ef4444"]
              }]
            },
            options: {
              indexAxis: "y",
              responsive: true,
              plugins: {
                legend: { display: false }
              },
              scales: { x: { beginAtZero: true } }
            }
          });
        }
      }, 50);
    });
  }

  // Initial render
  renderFeedback();

  // Attach filter listener
  const sectionFilter = document.getElementById("sectionFilter");
  if (sectionFilter) {
    sectionFilter.addEventListener("change", function() {
      renderFeedback(this.value || null);
    });
  }
}

window.openStudentFeedback = openStudentFeedback;
window.submitStudentFeedback = submitStudentFeedback;
window.openSchedule = openSchedule;


// ================= VIEW ATTENDANCE (TEACHER) =================
function openAttendanceView() {
  const area = document.getElementById("teacherToolArea");
  const grid = document.getElementById("teacherButtonsGrid");

  grid.style.display = "none";
  area.classList.remove("hidden");

  let records = [];
  
  // Debug: log all localStorage keys
  console.log('All localStorage keys:', Object.keys(localStorage));

  // Read all attendance records
  Object.keys(localStorage).forEach(key => {
    if (key.startsWith("attendance_section_")) {
      const section = key.replace("attendance_section_", "");
      console.log('Processing key:', key, 'Section:', section);
      
      try {
        const attendanceArray = JSON.parse(localStorage.getItem(key)) || [];
        console.log('Parsed attendance array for section ' + section + ':', attendanceArray);
        
        attendanceArray.forEach((recordData, idx) => {
          console.log('Record ' + idx + ':', recordData);
          
          const presentList = recordData.present && Array.isArray(recordData.present) ? recordData.present : [];
          let absentList = recordData.absent && Array.isArray(recordData.absent) ? recordData.absent : [];
          
          // If absent array is missing/empty, calculate it from present using student list
          if (absentList.length === 0 && presentList.length > 0) {
            const sectionStudents = SECTION_STUDENTS[section] || [];
            absentList = sectionStudents.filter(s => !presentList.includes(s));
          }
          
          const absentCount = absentList.length;
          const presentCount = presentList.length;
          
          console.log('Present list:', presentList, 'Absent list:', absentList, 'Present count:', presentCount, 'Absent count:', absentCount);
          
          records.push({
            section: section,
            date: recordData.date || new Date().toLocaleDateString(),
            present: presentList,
            absent: absentList,
            presentCount: presentCount,
            absentCount: absentCount,
            recordIndex: key + '_' + idx
          });
        });
      } catch (e) {
        console.error('Error parsing attendance data for ' + key + ':', e);
      }
    }
  });

  console.log('Total records loaded:', records);

  // Get unique dates for filter
  const uniqueDates = [...new Set(records.map(r => r.date))];

  area.innerHTML = `
    <div class="teacher-page">
      <h2>📄 Attendance Summary</h2>

      <div style="margin-bottom:15px;">
        <label style="margin-right:10px;"><strong>Filter by Date:</strong></label>
        <select id="dateFilter" style="padding:6px; border:1px solid #2563eb; border-radius:4px;">
          <option value="">All Dates</option>
          ${uniqueDates.map(d => `<option value="${d}">${d}</option>`).join("")}
        </select>
      </div>

      ${
        records.length === 0
          ? "<p>No attendance recorded yet.</p>"
          : `
        <table class="data-table" id="attendanceSummaryTable">
          <thead>
            <tr>
              <th>Section</th>
              <th>Date</th>
              <th>Present Count</th>
              <th>Absent Count</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            ${records.map((r, idx) => {
              console.log('Rendering row ' + idx + ':', r);
              return `
              <tr>
                <td>${r.section}</td>
                <td>${r.date}</td>
                <td><strong>${r.presentCount}</strong></td>
                <td><strong>${r.absentCount}</strong></td>
                <td><button class="submit-btn" onclick="viewAttendanceDetails('${r.recordIndex}')" style="padding:4px 8px; font-size:12px;">View List</button></td>
              </tr>
            `;
            }).join("")}
          </tbody>
        </table>
      `}

      <button class="submit-btn mt-4" onclick="closeTeacherTool()">⬅ Back</button>
    </div>
  `;

  // Attach event listener for date filter
  const dateFilter = document.getElementById("dateFilter");
  if (dateFilter) {
    dateFilter.addEventListener("change", function() {
      const selectedDate = this.value;
      const rows = document.querySelectorAll("#attendanceSummaryTable tbody tr");
      rows.forEach(row => {
        const rowDate = row.cells[1].textContent.trim();
        if (selectedDate === "" || rowDate === selectedDate) {
          row.style.display = "";
        } else {
          row.style.display = "none";
        }
      });
    });
  }
}

function viewAttendanceDetails(recordIdentifier) {
  let targetRecord = null;

  // Parse the record identifier
  const parts = recordIdentifier.split('_');
  let section = null;
  let recordIdx = null;

  // Find the matching record
  Object.keys(localStorage).forEach(key => {
    if (key.startsWith("attendance_section_")) {
      const sec = key.replace("attendance_section_", "");
      try {
        const attendanceArray = JSON.parse(localStorage.getItem(key)) || [];
        attendanceArray.forEach((recordData, idx) => {
          if (key === 'attendance_section_' + recordIdentifier.split('_')[2] && idx === parseInt(recordIdentifier.split('_')[3])) {
            const presentList = recordData.present && Array.isArray(recordData.present) ? recordData.present : [];
            
            // Use saved absent array, or calculate if missing
            let absentList = recordData.absent && Array.isArray(recordData.absent) ? recordData.absent : [];
            
            // If absent array is missing/empty, calculate it from present
            if (absentList.length === 0 && presentList.length > 0) {
              const sectionStudents = SECTION_STUDENTS[sec] || [];
              absentList = sectionStudents.filter(s => !presentList.includes(s));
            }
            
            targetRecord = {
              section: sec,
              date: recordData.date || new Date().toLocaleDateString(),
              present: presentList,
              absent: absentList
            };
          }
        });
      } catch (e) {
        console.error('Error parsing:', e);
      }
    }
  });

  // Fallback: try simpler approach if above didn't work
  if (!targetRecord) {
    Object.keys(localStorage).forEach(key => {
      if (key.startsWith("attendance_section_")) {
        const sec = key.replace("attendance_section_", "");
        try {
          const attendanceArray = JSON.parse(localStorage.getItem(key)) || [];
          if (attendanceArray.length > 0 && !targetRecord) {
            const recordData = attendanceArray[attendanceArray.length - 1]; // Get latest
            const presentList = recordData.present && Array.isArray(recordData.present) ? recordData.present : [];
            
            // Use saved absent array, or calculate if missing
            let absentList = recordData.absent && Array.isArray(recordData.absent) ? recordData.absent : [];
            
            // If absent array is missing/empty, calculate it from present
            if (absentList.length === 0 && presentList.length > 0) {
              const sectionStudents = SECTION_STUDENTS[sec] || [];
              absentList = sectionStudents.filter(s => !presentList.includes(s));
            }
            
            targetRecord = {
              section: sec,
              date: recordData.date || new Date().toLocaleDateString(),
              present: presentList,
              absent: absentList
            };
          }
        } catch (e) {}
      }
    });
  }

  if (!targetRecord) {
    alert('Could not find attendance record');
    return;
  }

  const win = window.open("", "_blank");
  win.document.write(`
    <html>
      <head><title>Attendance Details - ${targetRecord.section} (${targetRecord.date})</title></head>
      <body style="font-family: Arial; padding: 20px; background: linear-gradient(135deg, #a8edea, #fed6e3);">
        <div style="background: rgba(255,255,255,0.75); padding:20px; border-radius:12px; box-shadow: 0 6px 18px rgba(0,0,0,0.12);">
          <h2 style="color:#2563eb;">Attendance Details</h2>
          <p><b>Section:</b> ${targetRecord.section} | <b>Date:</b> ${targetRecord.date}</p>
          
          <h3 style="color:#059669; margin-top:20px;">✅ Present Students (${targetRecord.present.length})</h3>
          <ul style="background:#d1fae5; padding:10px; border-radius:6px; list-style-position:inside;">
            ${targetRecord.present.length > 0 ? targetRecord.present.map(s => `<li>${s}</li>`).join("") : "<li>No students present</li>"}
          </ul>

          <h3 style="color:#dc2626; margin-top:20px;">❌ Absent Students (${targetRecord.absent.length})</h3>
          <ul style="background:#fee2e2; padding:10px; border-radius:6px; list-style-position:inside;">
            ${targetRecord.absent.length > 0 ? targetRecord.absent.map(s => `<li>${s}</li>`).join("") : "<li>No absent students</li>"}
          </ul>

          <button onclick="window.close()" style="margin-top:20px; background:#2563eb; color:white; border:none; padding:8px 16px; border-radius:8px; cursor:pointer;">Close</button>
        </div>
      </body>
    </html>
  `);
}



window.openAttendanceView = openAttendanceView;
window.downloadAttendance = downloadAttendance;
window.closeTeacherTool = closeTeacherTool;



// ========== COMMON BACK HANDLER ==========
function closeTeacherTool() {
  const area = document.getElementById("teacherToolArea");
  const grid = document.getElementById("teacherButtonsGrid");

  area.classList.add("hidden");
  area.innerHTML = "";
  grid.style.display = "";
}

function downloadAttendancePDF() {
const data = window._filteredAttendance || [];
let content = "Attendance Records";
data.forEach(r => {
content += `Section ${r.section} | ${new Date(r.date).toLocaleDateString()} | Present: ${r.present.length}
`;
});


const blob = new Blob([content], { type: "application/pdf" });
const a = document.createElement("a");
a.href = URL.createObjectURL(blob);
a.download = "attendance.pdf";
a.click();
}


function downloadMarksPDF() {
const data = window._filteredMarks || [];
let content = "Marks Records";
data.forEach(r => {
content += `Section ${r.section} | ${r.name} | ${r.marks ?? "Absent"}
`;
});


const blob = new Blob([content], { type: "application/pdf" });
const a = document.createElement("a");
a.href = URL.createObjectURL(blob);
a.download = "marks.pdf";
a.click();
}

document.addEventListener("DOMContentLoaded", () => {
  loadStudentData();     // already existing
  loadStudentMarks();   // new function you added
  displayName();
});

// Attempt to sync any locally saved items to server on startup (best-effort)
async function syncLocalToServer() {
  // Attendance
  try {
    const keys = Object.keys(localStorage).filter(k => k.startsWith('attendance_section_'));
    for (const k of keys) {
      try {
        const section = k.replace('attendance_section_', '');
        const days = JSON.parse(localStorage.getItem(k)) || [];
        for (const d of days) {
          await apiFetch('/api/attendance', { method: 'POST', body: JSON.stringify({ section, date: d.date, present: d.present }) });
        }
        localStorage.removeItem(k);
        console.info('Synced attendance', k);
      } catch (e) { console.warn('Unable to sync', k, e); }
    }
  } catch (e) { console.warn('Attendance sync failure', e); }

  // Marks
  try {
    const keys = Object.keys(localStorage).filter(k => k.startsWith('marks_'));
    for (const k of keys) {
      try {
        const parts = k.split('_');
        const examType = parts[1];
        const section = parts[3];
        const payload = JSON.parse(localStorage.getItem(k));
        await apiFetch('/api/student/marks', { method: 'POST', body: JSON.stringify({ section, examType, records: payload }) });
        localStorage.removeItem(k);
        console.info('Synced marks', k);
      } catch (e) { console.warn('Unable to sync marks', k, e); }
    }
  } catch (e) { console.warn('Marks sync failure', e); }

  // Feedback
  try {
    const key = 'student_feedback';
    const arr = JSON.parse(localStorage.getItem(key)) || [];
    if (arr.length) {
      for (const f of arr) {
        try { await apiFetch('/api/feedback', { method: 'POST', body: JSON.stringify(f) }); } catch (e) { console.warn('Feedback item failed', e); }
      }
      localStorage.removeItem(key);
      console.info('Synced feedback');
    }
  } catch (e) { console.warn('Feedback sync failure', e); }

  // Announcements
  try {
    const key = 'announcements';
    const arr = JSON.parse(localStorage.getItem(key)) || [];
    if (arr.length) {
      for (const m of arr) {
        try { await apiFetch('/api/announcements', { method: 'POST', body: JSON.stringify({ message: m }) }); } catch (e) { console.warn('Announcement failed', e); }
      }
      localStorage.removeItem(key);
      console.info('Synced announcements');
    }
  } catch (e) { console.warn('Announcements sync failure', e); }
}

// Run sync after short delay so auth/login can complete if user logs in on page load
setTimeout(() => { syncLocalToServer().catch(e => console.warn('Sync process error', e)); }, 1200);




