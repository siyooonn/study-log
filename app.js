// StudyLog Application Logic

// -------------------------------------------------------------
// State Management & Constants
// -------------------------------------------------------------
let currentUser = null;
let timerInterval = null;
let timerSeconds = 0;
let isTimerRunning = false;
let isTimerPaused = false;

// Chart.js instances (saved globally to destroy/rebuild on data changes)
let trendChartInstance = null;
let ratioChartInstance = null;

const SUBJECT_COLORS = {
  '국어': { border: '#f87171', bg: 'rgba(248, 113, 113, 0.6)', badgeClass: 'subject-badge-kor' },
  '수학': { border: '#60a5fa', bg: 'rgba(96, 165, 250, 0.6)', badgeClass: 'subject-badge-math' },
  '영어': { border: '#34d399', bg: 'rgba(52, 211, 153, 0.6)', badgeClass: 'subject-badge-eng' },
  '러시아어': { border: '#fbbf24', bg: 'rgba(251, 191, 36, 0.6)', badgeClass: 'subject-badge-rus' },
  '컴퓨터과학': { border: '#a78bfa', bg: 'rgba(167, 139, 250, 0.6)', badgeClass: 'subject-badge-cs' }
};

// -------------------------------------------------------------
// App Initialization
// -------------------------------------------------------------
document.addEventListener('DOMContentLoaded', () => {
  // Update Header Clock
  updateClock();
  setInterval(updateClock, 1000);

  // Initialize Session
  checkUserSession();

  // Setup Event Listeners
  setupEventListeners();

  // Draw Dashboard / Charts
  updateDashboard();
});

// Clock function
function updateClock() {
  const clockEl = document.getElementById('currentTime');
  if (clockEl) {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const date = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    clockEl.innerHTML = `<i class="far fa-clock"></i> ${year}-${month}-${date} ${hours}:${minutes}:${seconds}`;
  }
}

// -------------------------------------------------------------
// User Authentication Module
// -------------------------------------------------------------
function checkUserSession() {
  const storedUser = localStorage.getItem('studylog_current_user');
  const userProfileBtn = document.getElementById('userProfileBtn');
  const userProfileText = document.getElementById('userProfileText');
  const avatarText = document.getElementById('avatarText');

  if (storedUser) {
    currentUser = JSON.parse(storedUser);
    userProfileText.innerText = `${currentUser.nickname} 님`;
    avatarText.innerText = currentUser.nickname.charAt(0).toUpperCase();
  } else {
    currentUser = null;
    userProfileText.innerText = '로그인';
    avatarText.innerText = 'L';
    // Open auth modal on load if not logged in
    openAuthModal();
  }
}

function openAuthModal() {
  document.getElementById('authModal').classList.add('active');
  switchAuthTab('login');
}

function closeAuthModal() {
  document.getElementById('authModal').classList.remove('active');
  // Reset errors/success messages
  document.getElementById('authErrorMsg').style.display = 'none';
  document.getElementById('authSuccessMsg').style.display = 'none';
}

function switchAuthTab(tab) {
  const tabLogin = document.getElementById('tabLogin');
  const tabSignup = document.getElementById('tabSignup');
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');

  if (tab === 'login') {
    tabLogin.classList.add('active');
    tabSignup.classList.remove('active');
    loginForm.classList.add('active');
    signupForm.classList.remove('active');
  } else {
    tabLogin.classList.remove('active');
    tabSignup.classList.add('active');
    loginForm.classList.remove('active');
    signupForm.classList.add('active');
  }
}

// Handle login submit
function handleLoginSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value.trim();
  const errorMsg = document.getElementById('authErrorMsg');

  errorMsg.style.display = 'none';

  const users = JSON.parse(localStorage.getItem('studylog_users') || '[]');
  const user = users.find(u => u.email === email && u.password === password);

  if (user) {
    // Save current user session
    localStorage.setItem('studylog_current_user', JSON.stringify(user));
    showToast(`${user.nickname}님, 환영합니다!`, 'success');
    
    // Seed sample data if they are new and have no logs
    seedSampleDataIfEmpty(email);

    checkUserSession();
    closeAuthModal();
    updateDashboard();
    
    // Clear form inputs
    document.getElementById('loginForm').reset();
  } else {
    errorMsg.innerText = '이메일 또는 비밀번호가 일치하지 않습니다.';
    errorMsg.style.display = 'block';
  }
}

// Handle signup submit
function handleSignupSubmit(event) {
  event.preventDefault();
  const email = document.getElementById('signupEmail').value.trim();
  const nickname = document.getElementById('signupNickname').value.trim();
  const password = document.getElementById('signupPassword').value.trim();
  const confirmPassword = document.getElementById('signupConfirmPassword').value.trim();
  
  const errorMsg = document.getElementById('authErrorMsg');
  const successMsg = document.getElementById('authSuccessMsg');

  errorMsg.style.display = 'none';
  successMsg.style.display = 'none';

  // 1. Password confirmation
  if (password !== confirmPassword) {
    errorMsg.innerText = '비밀번호가 서로 일치하지 않습니다.';
    errorMsg.style.display = 'block';
    return;
  }

  // 2. Email duplication check
  const users = JSON.parse(localStorage.getItem('studylog_users') || '[]');
  if (users.some(u => u.email === email)) {
    errorMsg.innerText = '이미 등록된 이메일 주소입니다.';
    errorMsg.style.display = 'block';
    return;
  }

  // 3. Register user
  const newUser = { email, nickname, password };
  users.push(newUser);
  localStorage.setItem('studylog_users', JSON.stringify(users));

  successMsg.innerText = '회원가입이 완료되었습니다! 로그인 해주세요.';
  successMsg.style.display = 'block';

  // Clear signup form and switch to login tab
  document.getElementById('signupForm').reset();
  setTimeout(() => {
    switchAuthTab('login');
    document.getElementById('loginEmail').value = email;
  }, 1200);
}

// Logout trigger
function handleLogout() {
  if (confirm('로그아웃 하시겠습니까?')) {
    // If timer is running, stop it
    if (isTimerRunning) {
      stopStopwatch(false); // Discard changes or alert
    }
    localStorage.removeItem('studylog_current_user');
    showToast('로그아웃 되었습니다.', 'success');
    checkUserSession();
    updateDashboard();
  }
}

// -------------------------------------------------------------
// Notification System (Toast)
// -------------------------------------------------------------
function showToast(message, type = 'success') {
  const toast = document.getElementById('toastNotification');
  if (!toast) return;

  toast.innerText = message;
  toast.className = `toast show ${type}`;

  setTimeout(() => {
    toast.classList.remove('show');
  }, 3000);
}

// -------------------------------------------------------------
// Dummy Data Seeder
// -------------------------------------------------------------
function seedSampleDataIfEmpty(email) {
  const logs = JSON.parse(localStorage.getItem('studylog_records') || '[]');
  const userLogs = logs.filter(log => log.email === email);

  if (userLogs.length === 0) {
    // Generate realistic logs for the past 7 days (including today)
    const subjects = ['국어', '수학', '영어', '러시아어', '컴퓨터과학'];
    const seededLogs = [...logs];
    
    const today = new Date();
    
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      
      // Select 2 to 4 subjects for this day
      const numSubjects = Math.floor(Math.random() * 3) + 2; // 2, 3, or 4
      const shuffledSubjects = [...subjects].sort(() => 0.5 - Math.random());
      const dailySubjects = shuffledSubjects.slice(0, numSubjects);
      
      dailySubjects.forEach(subject => {
        // Study duration between 30 mins (1800s) and 140 mins (8400s)
        const durationSecs = (Math.floor(Math.random() * 110) + 30) * 60;
        
        // Random time during the day
        const logTime = new Date(d);
        logTime.setHours(9 + Math.floor(Math.random() * 10), Math.floor(Math.random() * 60));

        seededLogs.push({
          id: 'mock_' + Math.random().toString(36).substr(2, 9),
          email: email,
          subject: subject,
          durationSeconds: durationSecs,
          date: dateStr,
          timestamp: logTime.getTime(),
          method: Math.random() > 0.3 ? 'timer' : 'manual'
        });
      });
    }

    localStorage.setItem('studylog_records', JSON.stringify(seededLogs));
    
    // Seed initial goal if not exists
    const goals = JSON.parse(localStorage.getItem('studylog_goals') || '{}');
    if (!goals[email]) {
      goals[email] = 6; // Default to 6 hours
      localStorage.setItem('studylog_goals', JSON.stringify(goals));
    }

    showToast('원활한 체험을 위해 7일간의 학습 샘플 데이터가 생성되었습니다!', 'success');
  }
}

// -------------------------------------------------------------
// Goal Management Module
// -------------------------------------------------------------
function getDailyGoal() {
  if (!currentUser) return 6; // default 6h
  const goals = JSON.parse(localStorage.getItem('studylog_goals') || '{}');
  return goals[currentUser.email] || 6;
}

function updateDailyGoal(hours) {
  if (!currentUser) {
    openAuthModal();
    return;
  }
  
  if (hours < 1 || hours > 24) {
    showToast('목표 시간은 1시간에서 24시간 사이여야 합니다.', 'error');
    return;
  }

  const goals = JSON.parse(localStorage.getItem('studylog_goals') || '{}');
  goals[currentUser.email] = hours;
  localStorage.setItem('studylog_goals', JSON.stringify(goals));
  
  showToast(`목표 시간이 ${hours}시간으로 변경되었습니다.`, 'success');
  updateDashboard();
}

// -------------------------------------------------------------
// Stopwatch Timer Module
// -------------------------------------------------------------
function setupEventListeners() {
  // Auth button click (login or logout depending on session)
  document.getElementById('userProfileBtn').addEventListener('click', () => {
    if (currentUser) {
      handleLogout();
    } else {
      openAuthModal();
    }
  });

  // Close modal when clicking background
  document.getElementById('authModal').addEventListener('click', (e) => {
    if (e.target.id === 'authModal') {
      closeAuthModal();
    }
  });

  // Goal update click
  document.getElementById('updateGoalBtn').addEventListener('click', () => {
    const inputVal = parseInt(document.getElementById('goalInput').value);
    if (!isNaN(inputVal)) {
      updateDailyGoal(inputVal);
    }
  });

  // Timer controls
  document.getElementById('startTimerBtn').addEventListener('click', startStopwatch);
  document.getElementById('pauseTimerBtn').addEventListener('click', pauseStopwatch);
  document.getElementById('stopTimerBtn').addEventListener('click', () => stopStopwatch(true));

  // Subject selector updating display text
  const subjectSelect = document.getElementById('subjectSelect');
  const timerSubjectDisplay = document.getElementById('timerSubjectDisplay');
  subjectSelect.addEventListener('change', () => {
    timerSubjectDisplay.innerText = subjectSelect.value;
  });
  timerSubjectDisplay.innerText = subjectSelect.value;

  // Manual input submit
  document.getElementById('saveManualBtn').addEventListener('click', handleManualSubmit);
  
  // Set default manual date picker to today
  const todayStr = new Date().toISOString().split('T')[0];
  document.getElementById('manualDateInput').value = todayStr;
}

function startStopwatch() {
  if (!currentUser) {
    showToast('공부 시간을 기록하려면 로그인이 필요합니다.', 'error');
    openAuthModal();
    return;
  }

  if (isTimerRunning && !isTimerPaused) return;

  isTimerRunning = true;
  isTimerPaused = false;

  // UI state updates
  document.getElementById('startTimerBtn').style.display = 'none';
  document.getElementById('pauseTimerBtn').style.display = 'block';
  document.getElementById('stopTimerBtn').disabled = false;
  document.getElementById('timerCircle').className = 'timer-circle active';
  document.getElementById('subjectSelect').disabled = true;

  const timerTimeEl = document.getElementById('timerTime');
  const startTime = Date.now() - (timerSeconds * 1000);

  timerInterval = setInterval(() => {
    const elapsedMs = Date.now() - startTime;
    timerSeconds = Math.floor(elapsedMs / 1000);
    timerTimeEl.innerText = formatDuration(timerSeconds);
  }, 1000);

  showToast('공부 타이머가 작동하기 시작했습니다. 집중해봅시다!', 'success');
}

function pauseStopwatch() {
  if (!isTimerRunning) return;

  clearInterval(timerInterval);
  isTimerPaused = true;

  document.getElementById('startTimerBtn').style.display = 'block';
  document.getElementById('startTimerBtn').innerHTML = '<i class="fas fa-play"></i> 계속';
  document.getElementById('pauseTimerBtn').style.display = 'none';
  document.getElementById('timerCircle').className = 'timer-circle paused';

  showToast('타이머가 일시정지되었습니다.', 'warning');
}

function stopStopwatch(shouldSave = true) {
  if (!isTimerRunning) return;

  clearInterval(timerInterval);
  const totalSeconds = timerSeconds;
  const subject = document.getElementById('subjectSelect').value;

  // Reset timer state
  timerSeconds = 0;
  isTimerRunning = false;
  isTimerPaused = false;

  // Reset UI
  document.getElementById('timerTime').innerText = '00:00:00';
  document.getElementById('startTimerBtn').style.display = 'block';
  document.getElementById('startTimerBtn').innerHTML = '<i class="fas fa-play"></i> 시작';
  document.getElementById('pauseTimerBtn').style.display = 'none';
  document.getElementById('stopTimerBtn').disabled = true;
  document.getElementById('timerCircle').className = 'timer-circle';
  document.getElementById('subjectSelect').disabled = false;

  if (shouldSave && totalSeconds > 0) {
    if (totalSeconds < 10) {
      showToast('기록이 너무 짧아 저장되지 않았습니다. (최소 10초)', 'error');
      return;
    }

    saveStudyRecord(subject, totalSeconds, new Date().toISOString().split('T')[0], 'timer');
    showToast(`${subject} 공부 시간 ${formatDurationKorean(totalSeconds)}이 기록되었습니다. 수고하셨습니다!`, 'success');
  }
}

// -------------------------------------------------------------
// Manual Entry Form
// -------------------------------------------------------------
function handleManualSubmit() {
  if (!currentUser) {
    showToast('공부 시간을 기록하려면 로그인이 필요합니다.', 'error');
    openAuthModal();
    return;
  }

  const subject = document.getElementById('manualSubjectSelect').value;
  const durationMins = parseInt(document.getElementById('manualDurationInput').value);
  const dateVal = document.getElementById('manualDateInput').value;

  if (isNaN(durationMins) || durationMins <= 0) {
    showToast('시간을 양의 정수(분 단위)로 입력해주세요.', 'error');
    return;
  }
  if (durationMins > 1440) {
    showToast('하루 공부 시간이 24시간(1440분)을 넘길 수 없습니다.', 'error');
    return;
  }
  if (!dateVal) {
    showToast('공부한 날짜를 선택해주세요.', 'error');
    return;
  }

  const durationSecs = durationMins * 60;
  saveStudyRecord(subject, durationSecs, dateVal, 'manual');
  
  showToast(`수동 입력으로 ${subject} ${durationMins}분이 기록되었습니다.`, 'success');

  // Reset Form
  document.getElementById('manualDurationInput').value = '';
  // Set default manual date picker to today
  const todayStr = new Date().toISOString().split('T')[0];
  document.getElementById('manualDateInput').value = todayStr;
}

// -------------------------------------------------------------
// Data Aggregation & Storage
// -------------------------------------------------------------
function saveStudyRecord(subject, durationSecs, dateString, method) {
  const logs = JSON.parse(localStorage.getItem('studylog_records') || '[]');
  
  const newRecord = {
    id: 'log_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    email: currentUser.email,
    subject: subject,
    durationSeconds: durationSecs,
    date: dateString,
    timestamp: Date.now(),
    method: method
  };

  logs.push(newRecord);
  localStorage.setItem('studylog_records', JSON.stringify(logs));
  
  updateDashboard();
}

// Helper formats
function formatDuration(totalSeconds) {
  const h = String(Math.floor(totalSeconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, '0');
  const s = String(totalSeconds % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

function formatDurationKorean(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  
  let result = '';
  if (h > 0) result += `${h}시간 `;
  if (m > 0) result += `${m}분 `;
  if (s > 0 && h === 0) result += `${s}초`; // Only show seconds if total is < 1 hour
  return result.trim() || '0초';
}

// -------------------------------------------------------------
// Dashboard Rendering & Charting (Chart.js)
// -------------------------------------------------------------
function updateDashboard() {
  if (!currentUser) {
    // Reset view to blank state
    resetDashboardToGuest();
    return;
  }

  const allLogs = JSON.parse(localStorage.getItem('studylog_records') || '[]');
  const userLogs = allLogs.filter(log => log.email === currentUser.email);
  
  // Date Helpers
  const todayStr = new Date().toISOString().split('T')[0];

  // 1. Calculate Today's accumulated study time
  const todayLogs = userLogs.filter(log => log.date === todayStr);
  const todayTotalSeconds = todayLogs.reduce((sum, log) => sum + log.durationSeconds, 0);
  
  // Update Goal values & Progress Bar
  const dailyGoalHours = getDailyGoal();
  const dailyGoalSeconds = dailyGoalHours * 3600;
  const achievementRate = Math.min(Math.round((todayTotalSeconds / dailyGoalSeconds) * 100), 1000); // Allow over-achieving in text but clamp bar UI at 100%

  document.getElementById('goalHoursText').innerText = dailyGoalHours;
  document.getElementById('goalInput').value = dailyGoalHours;
  document.getElementById('achievementRatePercent').innerText = `${achievementRate}%`;
  document.getElementById('progressBarFill').style.width = `${Math.min(achievementRate, 100)}%`;
  document.getElementById('todayTotalText').innerText = formatDurationKorean(todayTotalSeconds);
  document.getElementById('goalTotalText').innerText = `${dailyGoalHours}시간`;
  document.getElementById('statTodayTotal').innerText = formatDurationKorean(todayTotalSeconds);

  // Apply colors to today's progress text
  if (achievementRate >= 100) {
    document.getElementById('achievementRatePercent').className = 'text-success';
  } else {
    document.getElementById('achievementRatePercent').className = 'text-primary';
  }

  // 2. Render Today's log items (sorted by timestamp desc)
  const todayLogsList = document.getElementById('todayLogsList');
  todayLogsList.innerHTML = '';
  
  const sortedTodayLogs = [...todayLogs].sort((a, b) => b.timestamp - a.timestamp);
  document.getElementById('timelineCountText').innerText = `${sortedTodayLogs.length}개 기록`;

  if (sortedTodayLogs.length === 0) {
    todayLogsList.innerHTML = '<div class="no-data-msg">오늘의 공부 기록이 없습니다.</div>';
  } else {
    sortedTodayLogs.forEach(log => {
      const subjectStyle = SUBJECT_COLORS[log.subject] || { border: '#fff', badgeClass: '' };
      const logTime = new Date(log.timestamp);
      const timeStr = `${String(logTime.getHours()).padStart(2, '0')}:${String(logTime.getMinutes()).padStart(2, '0')}`;
      
      const item = document.createElement('div');
      item.className = `log-item ${subjectStyle.badgeClass}`;
      item.innerHTML = `
        <div>
          <div class="log-subject">${log.subject}</div>
          <div class="log-date">${timeStr} · ${log.method === 'timer' ? '⏱️ 타이머' : '✍️ 수동'}</div>
        </div>
        <div class="log-time">${formatDurationKorean(log.durationSeconds)}</div>
      `;
      todayLogsList.appendChild(item);
    });
  }

  // 3. Calculate past 7 days cumulative statistics
  const recent7Days = [];
  const today = new Date();
  
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    recent7Days.push(d.toISOString().split('T')[0]);
  }

  const logs7Days = userLogs.filter(log => recent7Days.includes(log.date));
  const total7DaysSeconds = logs7Days.reduce((sum, log) => sum + log.durationSeconds, 0);
  document.getElementById('stat7DaysTotal').innerText = `${(total7DaysSeconds / 3600).toFixed(1)}시간`;

  // Subject Cumulative text for 7 days
  const subjectTotals = { '국어': 0, '수학': 0, '영어': 0, '러시아어': 0, '컴퓨터과학': 0 };
  logs7Days.forEach(log => {
    if (subjectTotals[log.subject] !== undefined) {
      subjectTotals[log.subject] += log.durationSeconds;
    }
  });

  const subjectTotalsList = document.getElementById('subjectTotalsList');
  subjectTotalsList.innerHTML = '';
  
  Object.keys(subjectTotals).forEach(subj => {
    const totalSecs = subjectTotals[subj];
    const totalHours = (totalSecs / 3600).toFixed(1);
    const color = SUBJECT_COLORS[subj].border;
    
    const row = document.createElement('div');
    row.className = 'subject-total-row';
    row.innerHTML = `
      <span class="subject-total-name">
        <span class="subject-dot" style="background-color: ${color};"></span>
        ${subj}
      </span>
      <span class="subject-total-val">${totalHours}시간</span>
    `;
    subjectTotalsList.appendChild(row);
  });

  // 4. Render Charts using Chart.js
  renderTrendChart(recent7Days, logs7Days, dailyGoalHours);
  renderRatioChart(subjectTotals);
}

function resetDashboardToGuest() {
  document.getElementById('goalHoursText').innerText = '6';
  document.getElementById('achievementRatePercent').innerText = '0%';
  document.getElementById('progressBarFill').style.width = '0%';
  document.getElementById('todayTotalText').innerText = '0시간';
  document.getElementById('goalTotalText').innerText = '6시간';
  document.getElementById('statTodayTotal').innerText = '0분';
  document.getElementById('stat7DaysTotal').innerText = '0시간';
  document.getElementById('todayLogsList').innerHTML = '<div class="no-data-msg">로그인이 필요합니다.</div>';
  document.getElementById('subjectTotalsList').innerHTML = '<div class="no-data-msg">데이터가 없습니다.</div>';
  
  if (trendChartInstance) {
    trendChartInstance.destroy();
    trendChartInstance = null;
  }
  if (ratioChartInstance) {
    ratioChartInstance.destroy();
    ratioChartInstance = null;
  }
}

// Chart.js helper: Trend mixed chart (Bar & Line)
function renderTrendChart(dateList, logs, goalHours) {
  const dailyDurations = dateList.map(date => {
    const dayLogs = logs.filter(log => log.date === date);
    const totalSecs = dayLogs.reduce((sum, log) => sum + log.durationSeconds, 0);
    return parseFloat((totalSecs / 3600).toFixed(2)); // in hours
  });

  // Labels as Day of Month (e.g. 06/21)
  const labels = dateList.map(date => {
    const parts = date.split('-');
    return `${parts[1]}/${parts[2]}`;
  });

  const ctx = document.getElementById('chartTrend').getContext('2d');
  
  if (trendChartInstance) {
    trendChartInstance.destroy();
  }

  // Create neon gradient
  const barGradient = ctx.createLinearGradient(0, 0, 0, 200);
  barGradient.addColorStop(0, 'rgba(99, 102, 241, 0.8)');
  barGradient.addColorStop(1, 'rgba(99, 102, 241, 0.1)');

  trendChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: labels,
      datasets: [
        {
          type: 'bar',
          label: '공부 시간 (시간)',
          data: dailyDurations,
          backgroundColor: barGradient,
          borderColor: '#6366f1',
          borderWidth: 1.5,
          borderRadius: 6,
          order: 2
        },
        {
          type: 'line',
          label: '목표 시간 (시간)',
          data: Array(7).fill(goalHours),
          borderColor: '#a855f7',
          borderWidth: 2,
          borderDash: [5, 5],
          pointRadius: 0,
          fill: false,
          order: 1
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: false // We use our custom legend in text
        },
        tooltip: {
          mode: 'index',
          intersect: false,
          backgroundColor: '#111322',
          titleFont: { family: 'Outfit', weight: 'bold' },
          bodyFont: { family: 'Outfit' },
          borderColor: 'rgba(99, 102, 241, 0.2)',
          borderWidth: 1
        }
      },
      scales: {
        x: {
          grid: {
            display: false,
            color: 'rgba(255, 255, 255, 0.05)'
          },
          ticks: {
            color: '#94a3b8',
            font: { family: 'Outfit', size: 10 }
          }
        },
        y: {
          grid: {
            color: 'rgba(255, 255, 255, 0.05)'
          },
          ticks: {
            color: '#94a3b8',
            font: { family: 'Outfit', size: 10 }
          },
          suggestedMax: Math.max(...dailyDurations, goalHours) + 1
        }
      }
    }
  });
}

// Chart.js helper: Doughnut chart
function renderRatioChart(subjectTotals) {
  const labels = Object.keys(subjectTotals);
  const data = labels.map(subj => parseFloat((subjectTotals[subj] / 3600).toFixed(2))); // in hours
  const total = data.reduce((sum, val) => sum + val, 0);

  const ctx = document.getElementById('chartRatio').getContext('2d');

  if (ratioChartInstance) {
    ratioChartInstance.destroy();
  }

  // If no data, show a grey ring
  if (total === 0) {
    ratioChartInstance = new Chart(ctx, {
      type: 'doughnut',
      data: {
        labels: ['데이터 없음'],
        datasets: [{
          data: [1],
          backgroundColor: ['rgba(255, 255, 255, 0.05)'],
          borderColor: ['rgba(255, 255, 255, 0.1)'],
          borderWidth: 1
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '70%',
        plugins: {
          legend: { display: false },
          tooltip: { enabled: false }
        }
      }
    });
    return;
  }

  const bgColors = labels.map(subj => SUBJECT_COLORS[subj].bg);
  const borderColors = labels.map(subj => SUBJECT_COLORS[subj].border);

  ratioChartInstance = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: data,
        backgroundColor: bgColors,
        borderColor: borderColors,
        borderWidth: 1.5,
        hoverOffset: 6
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '70%',
      plugins: {
        legend: {
          display: false
        },
        tooltip: {
          backgroundColor: '#111322',
          bodyColor: '#f8fafc',
          bodyFont: { family: 'Outfit' },
          callbacks: {
            label: function(context) {
              const val = context.raw || 0;
              const pct = ((val / total) * 100).toFixed(1);
              return ` ${context.label}: ${val}시간 (${pct}%)`;
            }
          },
          borderColor: 'rgba(99, 102, 241, 0.2)',
          borderWidth: 1
        }
      }
    }
  });
}
