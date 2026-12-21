// ==========================================
// 1. ข้อความเตือนสติสุดกวนตามระดับวิกฤต
// ==========================================
const QUOTES = {
  chill: [
    "🧊 ยังชิลได้อยู่ แต่อย่าชิลจนลืมว่าอาทิตย์หน้าก็มีสอบนะ",
    "☕ เวลาเหลือเฟือ จิบกาแฟดูซีรีส์ได้สักตอน... แค่ตอนเดียวนะ!",
    "🌱 วางแผนดีมีชัยไปกว่าครึ่ง เริ่มแตะๆ ไว้ก่อนเดี๋ยวไฟไม่ลนก้น"
  ],
  warning: [
    "⚠️ เริ่มตึงๆ แล้วนะเพื่อน อย่าเพิ่งไถฟีดเพลิน เดี๋ยวจะหาว่าไม่เตือน",
    "💻 เปิดไฟล์งานทิ้งไว้เฉยๆ โค้ดมันไม่ได้พิมพ์เองนะจ๊ะ",
    "⏳ นาฬิกากำลังเดิน ถ้าเริ่มตอนนี้คืนนี้ยังได้นอนเกิน 6 ชั่วโมง"
  ],
  danger: [
    "🚨 ขีดแดงแล้ว! ปิดแจ้งเตือนโซเชียลแล้วโฟกัสก่อนจะไม่ทันส่ง",
    "⚡ ระดับนี้คือจุดวัดใจ ชงกาแฟรอไว้เลย มีแววโต้รุ่งสูงมาก",
    "🧪 บั๊กไม่ได้หายไปเองตอนเรานอน ลุกขึ้นมาแก้ก่อนอาจารย์ตรวจ!"
  ],
  fire: [
    "🔥 ไฟไหม้บ้านแล้ว!! วางทุกอย่างแล้วปั่นเดี๋ยวนี้ ชีวิตนี้ไม่มีคำว่าพรุ่งนี้!",
    "🚒 เรียกรถดับเพลิงก็ไม่ทันแล้ว ปั่นให้คอมไพล์ผ่านก่อน เรื่องสวยค่อยว่ากัน!",
    "💀 เดดไลน์อยู่หน้าประตูแล้วเพื่อน คืนนี้ไม่ต้องนอน ภาวนาให้ไฟไม่ดับก็พอ!"
  ],
  done: [
    "🎉 รอดตายไปอีกหนึ่งงาน! พักสายตาแล้วไปลุยด่านต่อไปกัน"
  ]
};

const DIFFICULTY_LABELS = {
  1: "ชิลๆ",
  2: "ปานกลาง",
  3: "โหด",
  4: "นรกแตก"
};

// ==========================================
// 2. ระบบเสียงเอฟเฟกต์ (Web Audio API)
// ==========================================
let audioCtx = null;
let soundEnabled = true;

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  return audioCtx;
}

function playScanSound() {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = "sine";
  osc.frequency.setValueAtTime(320, ctx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(980, ctx.currentTime + 0.25);

  gain.gain.setValueAtTime(0.12, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + 0.28);
}

function playSirenSound() {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  const now = ctx.currentTime;

  [0, 0.28].forEach((offset) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(620, now + offset);
    osc.frequency.linearRampToValueAtTime(920, now + offset + 0.14);
    osc.frequency.linearRampToValueAtTime(620, now + offset + 0.26);

    gain.gain.setValueAtTime(0.08, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.27);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.27);
  });
}

function playSuccessSound() {
  if (!soundEnabled) return;
  const ctx = getAudioContext();
  const notes = [523.25, 659.25, 783.99];

  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = ctx.currentTime + i * 0.08;

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.12, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.22);
  });
}

// ==========================================
// 3. State และเชื่อมต่อ API (MongoDB)
// ==========================================
let tasks = [];

async function fetchTasks(triggerEffects = false) {
  try {
    const res = await fetch("/api/tasks");
    tasks = await res.json();
    renderTasks(triggerEffects);
  } catch (err) {
    console.error("โหลดข้อมูลไม่สำเร็จ:", err);
  }
}

// ==========================================
// 4. ระบบคำนวณความวิกฤต (Crisis Score)
// ==========================================
function evaluateTask(task) {
  if (task.done) {
    return {
      score: -1,
      level: "done",
      label: "✅ เสร็จแล้ว",
      badgeClass: "badge-done"
    };
  }

  const now = Date.now();
  const deadlineMs = new Date(task.deadline).getTime();
  const hoursLeft = (deadlineMs - now) / (1000 * 60 * 60);

  let score = 0;
  if (hoursLeft <= 0) {
    score = 100;
  } else {
    let timeUrgency = 12;
    if (hoursLeft <= 2) timeUrgency = 92;
    else if (hoursLeft <= 6) timeUrgency = 78;
    else if (hoursLeft <= 18) timeUrgency = 62;
    else if (hoursLeft <= 36) timeUrgency = 45;
    else if (hoursLeft <= 72) timeUrgency = 28;

    const remainingWork = (100 - task.progress) / 100;
    const difficultyBonus = (task.difficulty - 1) * 8 * remainingWork;
    score = Math.round(timeUrgency * (0.4 + 0.6 * remainingWork) + difficultyBonus);
    score = Math.max(5, Math.min(100, score));
  }

  if (score >= 80) {
    return { score, level: "fire", label: "🔥 ไฟไหม้บ้านแล้ว", badgeClass: "badge-fire" };
  }
  if (score >= 55) {
    return { score, level: "danger", label: "🚨 ขีดแดงอันตราย", badgeClass: "badge-danger" };
  }
  if (score >= 30) {
    return { score, level: "warning", label: "⚠️ เริ่มตึงๆ แล้วนะ", badgeClass: "badge-warning" };
  }
  return { score, level: "chill", label: "🧊 ชิลได้", badgeClass: "badge-chill" };
}

function pickQuote(level, idStr) {
  const list = QUOTES[level] || QUOTES.chill;
  const seed = idStr ? idStr.charCodeAt(idStr.length - 1) : 0;
  return list[Math.abs(seed) % list.length];
}

function formatCountdown(deadlineStr, isDone) {
  if (isDone) return "ส่งงานเรียบร้อยแล้ว";
  const diff = new Date(deadlineStr).getTime() - Date.now();

  if (diff <= 0) {
    const lateMins = Math.floor(Math.abs(diff) / 60000);
    const h = Math.floor(lateMins / 60);
    const m = lateMins % 60;
    return `เลยกำหนดมาแล้ว ${h} ชม. ${m} นาที!`;
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);

  const pad = (n) => String(n).padStart(2, "0");
  return days > 0
    ? `เหลือ ${days} วัน ${pad(hours)}:${pad(mins)}:${pad(secs)}`
    : `เหลือ ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

// ==========================================
// 5. การเรนเดอร์ UI
// ==========================================
const taskForm = document.getElementById("taskForm");
const taskTitleInput = document.getElementById("taskTitle");
const taskDateInput = document.getElementById("taskDate");
const taskTimeInput = document.getElementById("taskTime");
const taskDifficultyInput = document.getElementById("taskDifficulty");
const taskProgressInput = document.getElementById("taskProgress");
const progressValueSpan = document.getElementById("progressValue");
const taskListEl = document.getElementById("taskList");
const rankBtn = document.getElementById("rankBtn");
const sortOrderSelect = document.getElementById("sortOrder");
const soundToggleBtn = document.getElementById("soundToggle");
const demoBtn = document.getElementById("demoBtn");
const clearDoneBtn = document.getElementById("clearDoneBtn");
const sirenBar = document.getElementById("sirenBar");
const sleepBanner = document.getElementById("sleepBanner");
const sleepTitle = document.getElementById("sleepTitle");
const sleepDesc = document.getElementById("sleepDesc");
const totalPendingEl = document.getElementById("totalPending");
const fireCountEl = document.getElementById("fireCount");

function renderTasks(triggerEffects = false) {
  const evaluated = tasks.map((t) => ({
    ...t,
    eval: evaluateTask(t)
  }));

  const sortOrder = sortOrderSelect.value;
  evaluated.sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return sortOrder === "asc"
      ? a.eval.score - b.eval.score
      : b.eval.score - a.eval.score;
  });

  const pending = evaluated.filter((t) => !t.done);
  const fireTasks = pending.filter((t) => t.eval.level === "fire");
  const dangerTasks = pending.filter((t) => t.eval.level === "danger");

  totalPendingEl.textContent = pending.length;
  fireCountEl.textContent = fireTasks.length;

  updateStatusBanner(pending.length, fireTasks.length, dangerTasks.length);

  if (fireTasks.length > 0) {
    sirenBar.classList.remove("hidden");
    if (triggerEffects) {
      playSirenSound();
      document.body.classList.remove("screen-shake");
      void document.body.offsetWidth;
      document.body.classList.add("screen-shake");
    }
  } else {
    sirenBar.classList.add("hidden");
    if (triggerEffects) {
      playScanSound();
    }
  }

  if (evaluated.length === 0) {
    taskListEl.innerHTML = `
      <div class="empty-state">
        <p>📡 เรดาร์ว่างเปล่า... ยังไม่มีงานเข้าคิว</p>
        <p style="font-size: 0.85rem; margin-top: 6px;">ลองเพิ่มงานด้านบน หรือกดปุ่ม "🧪 โหลดงานตัวอย่าง" เพื่อทดสอบระบบ</p>
      </div>
    `;
    return;
  }

  taskListEl.innerHTML = evaluated
    .map((task) => {
      const { score, level, label, badgeClass } = task.eval;
      const quote = pickQuote(level, task._id);
      const deadlineText = new Date(task.deadline).toLocaleString("th-TH", {
        dateStyle: "medium",
        timeStyle: "short"
      });
      const [datePart, timePart] = (task.deadline || "").split("T");
      const safeDate = datePart || "";
      const safeTime = (timePart || "23:59").slice(0, 5);

      return `
        <article class="task-card level-${level}">
          <div class="card-top">
            <div class="card-title-wrap">
              <span class="level-badge ${badgeClass}">${label}</span>
              <h4>${escapeHtml(task.title)}</h4>
            </div>
            <div class="score-pill">
              ${task.done ? "DONE" : `CRISIS: ${score}/100`}
            </div>
          </div>

          <div class="meta-row">
            <span>📅 ส่ง: ${deadlineText}</span>
            <span>⏱️ <span class="countdown" data-countdown-id="${task._id}">${formatCountdown(task.deadline, task.done)}</span></span>
            <span>💀 ความโหด: ${DIFFICULTY_LABELS[task.difficulty]}</span>
          </div>

          <div class="quote-box">${quote}</div>

          <div class="card-bottom">
            <div class="progress-inline">
              <span>ความคืบหน้า: <strong>${task.progress}%</strong></span>
              ${
                !task.done
                  ? `<input type="range" min="0" max="100" step="5" value="${task.progress}" onchange="updateProgress('${task._id}', this.value)" />`
                  : ""
              }
            </div>

            <div class="card-actions">
              ${
                !task.done
                  ? `<button class="btn-edit" onclick="toggleEditDeadline('${task._id}')">🕒 แก้เวลาส่ง</button>`
                  : ""
              }
              <button class="btn-done" onclick="toggleDone('${task._id}')">
                ${task.done ? "↩️ ทำใหม่" : "✅ ปั่นเสร็จแล้ว"}
              </button>
              <button class="btn-delete" onclick="deleteTask('${task._id}')">
                🗑️ ลบ
              </button>
            </div>
          </div>

          <div id="edit-box-${task._id}" class="edit-deadline-box">
            <input type="date" id="edit-date-${task._id}" value="${safeDate}" />
            <input type="time" id="edit-time-${task._id}" value="${safeTime}" />
            <button class="btn-save-time" onclick="saveDeadline('${task._id}')">💾 บันทึกเวลาใหม่</button>
          </div>
        </article>
      `;
    })
    .join("");
}

function updateStatusBanner(pendingCount, fireCount, dangerCount) {
  sleepBanner.classList.remove("level-chill", "level-warning", "level-danger", "level-fire");

  if (pendingCount === 0) {
    sleepBanner.classList.add("level-chill");
    sleepTitle.textContent = "🌙 คืนนี้นอนหลับฝันดี 8 ชั่วโมงเต็ม!";
    sleepDesc.textContent = "ไม่มีงานค้างในระบบ พักผ่อนให้เต็มที่ก่อนพายุลูกใหม่จะมา";
  } else if (fireCount > 0) {
    sleepBanner.classList.add("level-fire");
    sleepTitle.textContent = `🔥 คาดการณ์ชั่วโมงนอนคืนนี้: 0 - 1.5 ชั่วโมง (ภาวะวิกฤต!)`;
    sleepDesc.textContent = `มีงานไฟไหม้บ้านอยู่ ${fireCount} งาน เตรียมเครื่องดื่มชูกำลังและปิดทุกสิ่งรบกวนเดี๋ยวนี้`;
  } else if (dangerCount > 0) {
    sleepBanner.classList.add("level-danger");
    sleepTitle.textContent = "⚡ คาดการณ์ชั่วโมงนอนคืนนี้: 3 - 4 ชั่วโมง";
    sleepDesc.textContent = "เริ่มเข้าสู่โซนอันตราย รีบปั่นงานขีดแดงให้จบก่อนเที่ยงคืนจะช่วยชีวิตได้";
  } else {
    sleepBanner.classList.add("level-warning");
    sleepTitle.textContent = "☕ คาดการณ์ชั่วโมงนอนคืนนี้: 6 - 7 ชั่วโมง";
    sleepDesc.textContent = "ยังคุมสถานการณ์ได้อยู่ ทยอยเคลียร์ทีละนิดอย่าปล่อยจนไฟลนก้น";
  }
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// ==========================================
// 6. การจัดการ Action ต่างๆ (เชื่อม API)
// ==========================================
window.setQuickDeadline = function (daysOffset, hour, minute) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const hh = String(hour).padStart(2, "0");
  const min = String(minute).padStart(2, "0");

  taskDateInput.value = `${yyyy}-${mm}-${dd}`;
  taskTimeInput.value = `${hh}:${min}`;
};

window.toggleEditDeadline = function (id) {
  const box = document.getElementById(`edit-box-${id}`);
  if (box) box.classList.toggle("open");
};

window.saveDeadline = async function (id) {
  const newDate = document.getElementById(`edit-date-${id}`).value;
  const newTime = document.getElementById(`edit-time-${id}`).value;
  if (!newDate || !newTime) return;

  await fetch(`/api/tasks/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ deadline: `${newDate}T${newTime}` })
  });
  await fetchTasks(false);
};

window.updateProgress = async function (id, newProgress) {
  await fetch(`/api/tasks/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ progress: Number(newProgress) })
  });
  await fetchTasks(false);
};

window.toggleDone = async function (id) {
  const task = tasks.find((t) => t._id === id);
  if (!task) return;
  const nextDone = !task.done;
  if (nextDone) playSuccessSound();

  await fetch(`/api/tasks/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      done: nextDone,
      progress: nextDone ? 100 : task.progress
    })
  });
  await fetchTasks(false);
};

window.deleteTask = async function (id) {
  await fetch(`/api/tasks/${id}`, { method: "DELETE" });
  await fetchTasks(false);
};

taskProgressInput.addEventListener("input", (e) => {
  progressValueSpan.textContent = `${e.target.value}%`;
});

taskForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = taskTitleInput.value.trim();
  const dateVal = taskDateInput.value;
  const timeVal = taskTimeInput.value;
  if (!title || !dateVal || !timeVal) return;

  const deadline = `${dateVal}T${timeVal}`;

  await fetch("/api/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title,
      deadline,
      difficulty: Number(taskDifficultyInput.value),
      progress: Number(taskProgressInput.value),
      done: false
    })
  });

  taskForm.reset();
  progressValueSpan.textContent = "0%";
  setDefaultDeadline();
  playScanSound();
  await fetchTasks(false);
});

rankBtn.addEventListener("click", () => {
  renderTasks(true);
});

sortOrderSelect.addEventListener("change", () => {
  renderTasks(false);
});

soundToggleBtn.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  soundToggleBtn.textContent = soundEnabled ? "🔊 เสียง: เปิด" : "🔇 เสียง: ปิด";
});

clearDoneBtn.addEventListener("click", async () => {
  await fetch("/api/tasks/done", { method: "DELETE" });
  await fetchTasks(false);
});

demoBtn.addEventListener("click", async () => {
  const now = Date.now();
  const toLocalInput = (ms) => {
    const d = new Date(ms);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  };

  const sampleTasks = [
    {
      title: "แก้บั๊กแล็บ Data Structure ส่งก่อนเที่ยงคืน",
      deadline: toLocalInput(now + 2.5 * 60 * 60 * 1000),
      difficulty: 4,
      progress: 15,
      done: false
    },
    {
      title: "ทำสไลด์พรีเซนต์โปรเจกต์กลุ่ม",
      deadline: toLocalInput(now + 14 * 60 * 60 * 1000),
      difficulty: 3,
      progress: 40,
      done: false
    },
    {
      title: "สรุปเลกเชอร์ฟิสิกส์วิศวกรรม",
      deadline: toLocalInput(now + 34 * 60 * 60 * 1000),
      difficulty: 2,
      progress: 50,
      done: false
    },
    {
      title: "ออกแบบหน้าเว็บโปรเจกต์เล่นๆ",
      deadline: toLocalInput(now + 100 * 60 * 60 * 1000),
      difficulty: 1,
      progress: 70,
      done: false
    }
  ];

  await fetch("/api/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(sampleTasks)
  });

  await fetchTasks(true);
});

function setDefaultDeadline() {
  setQuickDeadline(1, 23, 59);
}

setInterval(() => {
  tasks.forEach((task) => {
    const el = document.querySelector(`[data-countdown-id="${task._id}"]`);
    if (el) {
      el.textContent = formatCountdown(task.deadline, task.done);
    }
  });
}, 1000);

setDefaultDeadline();
fetchTasks(false);
