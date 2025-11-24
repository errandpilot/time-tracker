import { useEffect, useState, FormEvent } from 'react';
import './App.css';

type Project = {
  id: number;
  name: string;
  ownerId: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type Task = {
  id: number;
  name: string;
  projectId: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

type TimeEntry = {
  id: number;
  userId: number;
  projectId: number;
  taskId: number | null;
  subtaskId: number | null;
  startTime: string;
  endTime: string | null;
};

type Page = 'dashboard' | 'projects' | 'reports' | 'settings';

const API_BASE = 'http://192.168.101.104:3000';
// If your backend is on the same machine with port 3000 you can also use:
// const API_BASE = 'http://localhost:3000';

function isToday(dateStr: string) {
  const d = new Date(dateStr);
  const today = new Date();
  return (
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate()
  );
}

function isSameWeek(dateStr: string) {
  const d = new Date(dateStr);
  const today = new Date();

  const oneDayMs = 24 * 60 * 60 * 1000;
  const dayOfWeek = (today.getDay() + 6) % 7; // Monday = 0
  const monday = new Date(today.getTime() - dayOfWeek * oneDayMs);
  const sunday = new Date(monday.getTime() + 6 * oneDayMs);

  monday.setHours(0, 0, 0, 0);
  sunday.setHours(23, 59, 59, 999);

  return d >= monday && d <= sunday;
}

function formatDurationMs(ms: number) {
  if (ms < 0) ms = 0;
  const seconds = Math.floor(ms / 1000);
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  const parts: string[] = [];
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0 || hours > 0) parts.push(`${minutes}m`);
  parts.push(`${remainingSeconds}s`);
  return parts.join(' ');
}

function calculateEntryDuration(entry: TimeEntry): number {
  const start = new Date(entry.startTime).getTime();
  const end = entry.endTime ? new Date(entry.endTime).getTime() : Date.now();
  return end - start;
}

function groupEntriesByProject(
  entries: TimeEntry[],
  projects: Project[]
): { project: Project; totalMs: number }[] {
  const map = new Map<number, number>();

  for (const e of entries) {
    const duration = calculateEntryDuration(e);
    const current = map.get(e.projectId) ?? 0;
    map.set(e.projectId, current + duration);
  }

  return projects
    .filter((p) => map.has(p.id))
    .map((p) => ({
      project: p,
      totalMs: map.get(p.id) ?? 0,
    }))
    .sort((a, b) => b.totalMs - a.totalMs);
}

function groupEntriesByDay(entries: TimeEntry[]): {
  day: string;
  totalMs: number;
}[] {
  const map = new Map<string, number>();

  for (const e of entries) {
    const dateStr = new Date(e.startTime).toISOString().slice(0, 10);
    const duration = calculateEntryDuration(e);
    const current = map.get(dateStr) ?? 0;
    map.set(dateStr, current + duration);
  }

  return Array.from(map.entries())
    .map(([day, totalMs]) => ({ day, totalMs }))
    .sort((a, b) => (a.day < b.day ? -1 : 1));
}

function downloadCsv(filename: string, entries: TimeEntry[]) {
  const rows = [
    ['id', 'projectId', 'taskId', 'startTime', 'endTime'],
    ...entries.map((e) => [
      e.id,
      e.projectId,
      e.taskId ?? '',
      e.startTime,
      e.endTime ?? '',
    ]),
  ];

  const csvContent = rows.map((r) => r.join(',')).join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function App() {
  // THEME
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('tt_theme');
    return saved === 'dark' ? 'dark' : 'light';
  });

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    localStorage.setItem('tt_theme', next);
  };

  // AUTH
  const [token, setToken] = useState<string | null>(
    localStorage.getItem('tt_token')
  );
  const [userEmail, setUserEmail] = useState<string | null>(
    localStorage.getItem('tt_userEmail')
  );

  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [registerMode, setRegisterMode] = useState(false);
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // APP DATA
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [timeEntries, setTimeEntries] = useState<TimeEntry[]>([]);
  const [currentEntry, setCurrentEntry] = useState<TimeEntry | null>(null);

  const [activePage, setActivePage] = useState<Page>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(
    null
  );
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [newProjectName, setNewProjectName] = useState('');
  const [newTaskName, setNewTaskName] = useState('');

  const [apiError, setApiError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // TIME FOR HEADER + LIVE TIMER
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const liveCurrentDurationMs =
    currentEntry != null
      ? Date.now() - new Date(currentEntry.startTime).getTime()
      : 0;

  // PERSIST AUTH
  useEffect(() => {
    if (token) {
      localStorage.setItem('tt_token', token);
    } else {
      localStorage.removeItem('tt_token');
    }
  }, [token]);

  useEffect(() => {
    if (userEmail) {
      localStorage.setItem('tt_userEmail', userEmail);
    } else {
      localStorage.removeItem('tt_userEmail');
    }
  }, [userEmail]);

  const authHeaders: HeadersInit = token
    ? {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      }
    : {
        'Content-Type': 'application/json',
      };

  // LOAD DATA AFTER LOGIN
  const loadInitialData = async () => {
    setLoading(true);
    setApiError(null);
    try {
      const [projRes, tasksRes, entriesRes, currentRes] = await Promise.all([
        fetch(`${API_BASE}/projects`, { headers: authHeaders }),
        fetch(`${API_BASE}/tasks`, { headers: authHeaders }),
        fetch(`${API_BASE}/time-entries`, { headers: authHeaders }),
        fetch(`${API_BASE}/time-entries/current`, { headers: authHeaders }),
      ]);

      if (!projRes.ok) throw new Error('Failed to load projects');
      if (!tasksRes.ok) throw new Error('Failed to load tasks');
      if (!entriesRes.ok) throw new Error('Failed to load time entries');
      if (!currentRes.ok && currentRes.status !== 404) {
        throw new Error('Failed to load current time entry');
      }

      const projectsData = (await projRes.json()) as Project[];
      const tasksData = (await tasksRes.json()) as Task[];
      const entriesData = (await entriesRes.json()) as TimeEntry[];

      // Robust handling of /time-entries/current (may be empty or non-JSON)
      let currentData: TimeEntry | null = null;
      if (currentRes.ok) {
        const text = await currentRes.text();
        if (text && text.trim() !== '') {
          try {
            const rawCurrent = JSON.parse(text);
            if (rawCurrent && typeof rawCurrent === 'object') {
              if ((rawCurrent as any).id !== undefined) {
                currentData = rawCurrent as TimeEntry;
              } else if ((rawCurrent as any).current) {
                currentData = (rawCurrent as any).current as TimeEntry;
              }
            }
          } catch {
            currentData = null;
          }
        }
      }

      setProjects(projectsData);
      setTasks(tasksData);
      setTimeEntries(entriesData);
      setCurrentEntry(currentData);
    } catch (err: any) {
      setApiError(err.message || 'Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) {
      loadInitialData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // AUTH HANDLERS
  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: registerName,
          email: registerEmail,
          password: registerPassword,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Registration failed');
      }

      const data = await res.json();
      setToken(data.token); // backend returns { token: '...' }
      setUserEmail(registerEmail);
      setRegisterMode(false);
      setRegisterName('');
      setRegisterEmail('');
      setRegisterPassword('');
    } catch (err: any) {
      setAuthError(err.message || 'Registration error');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Login failed');
      }

      const data = await res.json();
      setToken(data.token); // backend returns { token: '...' }
      setUserEmail(loginEmail);
      setLoginPassword('');
    } catch (err: any) {
      setAuthError(err.message || 'Login error');
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = () => {
    setToken(null);
    setUserEmail(null);
    setProjects([]);
    setTasks([]);
    setTimeEntries([]);
    setCurrentEntry(null);
    setSelectedProjectId(null);
    setSelectedTaskId(null);
    setApiError(null);
  };

  // PROJECTS & TASKS
  const createProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    setApiError(null);
    try {
      const res = await fetch(`${API_BASE}/projects`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: newProjectName }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to create project');
      }
      const project = (await res.json()) as Project;
      setProjects((prev) => [...prev, project]);
      setNewProjectName('');
    } catch (err: any) {
      setApiError(err.message || 'Failed to create project');
    }
  };

  const createTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!newTaskName.trim() || !selectedProjectId) {
      alert('Select a project and enter a task name.');
      return;
    }
    setApiError(null);
    try {
      const res = await fetch(`${API_BASE}/tasks`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          name: newTaskName,
          projectId: selectedProjectId,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to create task');
      }
      const task = (await res.json()) as Task;
      setTasks((prev) => [...prev, task]);
      setNewTaskName('');
    } catch (err: any) {
      setApiError(err.message || 'Failed to create task');
    }
  };

  // TIMER
  const startTimer = async () => {
    if (!selectedProjectId || !selectedTaskId) {
      alert('Select both a project and a task first.');
      return;
    }
    setApiError(null);
    try {
      const res = await fetch(`${API_BASE}/time-entries/start`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          projectId: selectedProjectId,
          taskId: selectedTaskId,
          subtaskId: null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to start timer');
      }
      const entry = (await res.json()) as TimeEntry;
      setCurrentEntry(entry);
      setTimeEntries((prev) => [entry, ...prev]);
    } catch (err: any) {
      setApiError(err.message || 'Failed to start timer');
    }
  };

  const stopTimer = async () => {
    if (!currentEntry) return;
    setApiError(null);
    try {
      const res = await fetch(`${API_BASE}/time-entries/stop`, {
        method: 'POST',
        headers: authHeaders,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Failed to stop timer');
      }
      const updatedEntry = (await res.json()) as TimeEntry;
      setCurrentEntry(null);
      setTimeEntries((prev) =>
        prev.map((e) => (e.id === updatedEntry.id ? updatedEntry : e))
      );
    } catch (err: any) {
      setApiError(err.message || 'Failed to stop timer');
    }
  };

  // DERIVED DATA
  const todayEntries = timeEntries.filter((e) => isToday(e.startTime));
  const weekEntries = timeEntries.filter((e) => isSameWeek(e.startTime));

  const todayTotalMs = todayEntries.reduce(
    (sum, e) => sum + calculateEntryDuration(e),
    0
  );
  const weekTotalMs = weekEntries.reduce(
    (sum, e) => sum + calculateEntryDuration(e),
    0
  );

  const perProjectToday = groupEntriesByProject(todayEntries, projects);
  const perProjectWeek = groupEntriesByProject(weekEntries, projects);
  const perDayWeek = groupEntriesByDay(weekEntries);

  const selectedProjectTasks = selectedProjectId
    ? tasks.filter((t) => t.projectId === selectedProjectId)
    : [];

  // AUTH SCREEN
  if (!token) {
    return (
      <div className={`app-root theme-${theme}`}>
        <div className="auth-outer">
          <div className="auth-card">
            <header className="auth-header">
              <h1>Time Tracker</h1>
              <button className="theme-toggle" onClick={toggleTheme}>
                {theme === 'light' ? '🌙' : '☀️'}
              </button>
            </header>

            <div className="auth-tabs">
              <button
                className={!registerMode ? 'active' : ''}
                onClick={() => {
                  setRegisterMode(false);
                  setAuthError(null);
                }}
              >
                Login
              </button>
              <button
                className={registerMode ? 'active' : ''}
                onClick={() => {
                  setRegisterMode(true);
                  setAuthError(null);
                }}
              >
                Register
              </button>
            </div>

            {authError && <div className="error-banner">{authError}</div>}

            {registerMode ? (
              <form className="auth-form" onSubmit={handleRegister}>
                <div className="form-group">
                  <label>Name</label>
                  <input
                    value={registerName}
                    onChange={(e) => setRegisterName(e.target.value)}
                    placeholder="Your name"
                  />
                </div>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    value={registerEmail}
                    onChange={(e) => setRegisterEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <input
                    type="password"
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                  />
                </div>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={authLoading}
                >
                  {authLoading ? 'Registering…' : 'Register'}
                </button>
              </form>
            ) : (
              <form className="auth-form" onSubmit={handleLogin}>
                <div className="form-group">
                  <label>Email</label>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
                <div className="form-group">
                  <label>Password</label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                  />
                </div>
                <button
                  className="primary-button"
                  type="submit"
                  disabled={authLoading}
                >
                  {authLoading ? 'Logging in…' : 'Login'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // MAIN APP
  return (
    <div className={`app-root theme-${theme}`}>
      <div className="app-shell">
        <aside className="sidebar">
          <div className="sidebar-header">
            <h1>Time Tracker</h1>
            <button className="theme-toggle" onClick={toggleTheme}>
              {theme === 'light' ? '🌙' : '☀️'}
            </button>
          </div>

          <div className="user-info">
            <div className="user-avatar">{userEmail?.[0]?.toUpperCase()}</div>
            <div className="user-meta">
              <div className="user-email">{userEmail}</div>
              <button className="link-button" onClick={logout}>
                Logout
              </button>
            </div>
          </div>

          <nav className="sidebar-nav">
            <button
              className={activePage === 'dashboard' ? 'active' : ''}
              onClick={() => setActivePage('dashboard')}
            >
              Dashboard
            </button>
            <button
              className={activePage === 'projects' ? 'active' : ''}
              onClick={() => setActivePage('projects')}
            >
              Projects &amp; Tasks
            </button>
            <button
              className={activePage === 'reports' ? 'active' : ''}
              onClick={() => setActivePage('reports')}
            >
              Reports
            </button>
            <button
              className={activePage === 'settings' ? 'active' : ''}
              onClick={() => setActivePage('settings')}
            >
              Settings
            </button>
          </nav>

          {apiError && <div className="error-banner">{apiError}</div>}
        </aside>

        <main className="main-content">
          <header className="main-header">
            <div>
              <h2>
                {activePage === 'dashboard'
                  ? 'Dashboard'
                  : activePage === 'projects'
                  ? 'Projects & Tasks'
                  : activePage === 'reports'
                  ? 'Reports'
                  : 'Settings'}
              </h2>
              <p className="subtitle">
                {activePage === 'dashboard'
                  ? 'Track today’s work and current timer'
                  : activePage === 'projects'
                  ? 'Manage your projects and tasks'
                  : activePage === 'reports'
                  ? 'See your time breakdown and export data'
                  : 'Application preferences'}
              </p>
              {loading && <p className="loading-text">Loading…</p>}
            </div>
            <div className="now-indicator">
              <span>Now</span>
              <strong>{new Date(now).toLocaleTimeString()}</strong>
            </div>
          </header>

          <section className="content-section">
            {activePage === 'dashboard' && (
              <div className="dashboard-grid">
                <div className="card timer-card">
                  <h3>Current Timer</h3>
                  {currentEntry ? (
                    <>
                      <p className="timer-project">
                        Project:{' '}
                        {
                          projects.find((p) => p.id === currentEntry.projectId)
                            ?.name
                        }
                      </p>
                      <p className="timer-task">
                        Task:{' '}
                        {
                          tasks.find((t) => t.id === currentEntry.taskId)
                            ?.name
                        }
                      </p>
                      <p className="timer-duration">
                        {formatDurationMs(liveCurrentDurationMs)}
                      </p>
                      <button
                        className="primary-button danger"
                        onClick={stopTimer}
                      >
                        Stop Timer
                      </button>
                    </>
                  ) : (
                    <>
                      <p>No active timer.</p>
                      <div className="timer-controls">
                        <div className="form-group">
                          <label>Project</label>
                          <select
                            value={selectedProjectId ?? ''}
                            onChange={(e) => {
                              const v = e.target.value;
                              setSelectedProjectId(v ? Number(v) : null);
                              setSelectedTaskId(null);
                            }}
                          >
                            <option value="">Select project</option>
                            {projects.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Task</label>
                          <select
                            value={selectedTaskId ?? ''}
                            onChange={(e) =>
                              setSelectedTaskId(
                                e.target.value ? Number(e.target.value) : null
                              )
                            }
                          >
                            <option value="">Select task</option>
                            {selectedProjectTasks.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <button className="primary-button" onClick={startTimer}>
                        Start Timer
                      </button>
                    </>
                  )}
                </div>

                <div className="card summary-card">
                  <h3>Today&apos;s Summary</h3>
                  <p className="summary-line">
                    Total:{' '}
                    <strong>{formatDurationMs(todayTotalMs || 0)}</strong>
                  </p>
                  <p className="summary-line">
                    Entries: <strong>{todayEntries.length}</strong>
                  </p>
                  <h4>By Project</h4>
                  <ul className="summary-list">
                    {perProjectToday.length === 0 && (
                      <li className="empty">No entries yet today</li>
                    )}
                    {perProjectToday.map(({ project, totalMs }) => (
                      <li key={project.id}>
                        <span>{project.name}</span>
                        <span>{formatDurationMs(totalMs)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="card week-card">
                  <h3>This Week</h3>
                  <p className="summary-line">
                    Total:{' '}
                    <strong>{formatDurationMs(weekTotalMs || 0)}</strong>
                  </p>
                  <h4>By Day</h4>
                  <ul className="summary-list">
                    {perDayWeek.length === 0 && (
                      <li className="empty">No entries this week yet</li>
                    )}
                    {perDayWeek.map(({ day, totalMs }) => (
                      <li key={day}>
                        <span>{day}</span>
                        <span>{formatDurationMs(totalMs)}</span>
                      </li>
                    ))}
                  </ul>

                  <h4>By Project</h4>
                  <ul className="summary-list">
                    {perProjectWeek.map(({ project, totalMs }) => (
                      <li key={project.id}>
                        <span>{project.name}</span>
                        <span>{formatDurationMs(totalMs)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="card entries-card">
                  <h3>Today&apos;s Entries</h3>
                  <div className="time-entries-list">
                    {todayEntries.length === 0 && (
                      <p className="empty">No entries yet for today.</p>
                    )}
                    {todayEntries.map((e) => {
                      const proj = projects.find((p) => p.id === e.projectId);
                      const task = tasks.find((t) => t.id === e.taskId);
                      const dur = calculateEntryDuration(e);
                      return (
                        <div key={e.id} className="entry-item">
                          <div className="entry-main">
                            <div className="entry-title">
                              <span>{proj?.name ?? 'Unknown project'}</span>
                              <small>{task?.name ?? 'No task'}</small>
                            </div>
                            <div className="entry-time">
                              <span>
                                {new Date(e.startTime).toLocaleTimeString()} -{' '}
                                {e.endTime
                                  ? new Date(e.endTime).toLocaleTimeString()
                                  : '…'}
                              </span>
                              <strong>{formatDurationMs(dur)}</strong>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activePage === 'projects' && (
              <div className="projects-layout">
                <div className="card">
                  <h3>Projects</h3>
                  <form className="inline-form" onSubmit={createProject}>
                    <input
                      placeholder="New project name"
                      value={newProjectName}
                      onChange={(e) => setNewProjectName(e.target.value)}
                    />
                    <button className="primary-button" type="submit">
                      Add
                    </button>
                  </form>
                  <ul className="item-list">
                    {projects.map((p) => (
                      <li
                        key={p.id}
                        className={
                          selectedProjectId === p.id ? 'selected' : ''
                        }
                        onClick={() => {
                          setSelectedProjectId(p.id);
                          setSelectedTaskId(null);
                        }}
                      >
                        <span>{p.name}</span>
                        {!p.isActive && (
                          <span className="badge badge-muted">Inactive</span>
                        )}
                      </li>
                    ))}
                    {projects.length === 0 && (
                      <li className="empty">No projects yet.</li>
                    )}
                  </ul>
                </div>

                <div className="card">
                  <h3>Tasks</h3>
                  {selectedProjectId ? (
                    <>
                      <form className="inline-form" onSubmit={createTask}>
                        <input
                          placeholder="New task name"
                          value={newTaskName}
                          onChange={(e) => setNewTaskName(e.target.value)}
                        />
                        <button className="primary-button" type="submit">
                          Add
                        </button>
                      </form>
                      <ul className="item-list">
                        {selectedProjectTasks.map((t) => (
                          <li
                            key={t.id}
                            className={
                              selectedTaskId === t.id ? 'selected' : ''
                            }
                            onClick={() => setSelectedTaskId(t.id)}
                          >
                            <span>{t.name}</span>
                            {!t.isActive && (
                              <span className="badge badge-muted">
                                Inactive
                              </span>
                            )}
                          </li>
                        ))}
                        {selectedProjectTasks.length === 0 && (
                          <li className="empty">
                            No tasks for this project yet.
                          </li>
                        )}
                      </ul>
                    </>
                  ) : (
                    <p>Select a project on the left to see tasks.</p>
                  )}
                </div>
              </div>
            )}

            {activePage === 'reports' && (
              <div className="reports-layout">
                <div className="card">
                  <h3>Export Data</h3>
                  <p>Download your time entries as CSV files.</p>
                  <div className="button-row">
                    <button
                      className="secondary-button"
                      onClick={() =>
                        downloadCsv('today-time-entries.csv', todayEntries)
                      }
                    >
                      Download Today
                    </button>
                    <button
                      className="secondary-button"
                      onClick={() =>
                        downloadCsv(
                          'this-week-time-entries.csv',
                          weekEntries
                        )
                      }
                    >
                      Download This Week
                    </button>
                    <button
                      className="secondary-button"
                      onClick={() =>
                        downloadCsv('all-time-entries.csv', timeEntries)
                      }
                    >
                      Download All Entries
                    </button>
                  </div>
                </div>

                <div className="card">
                  <h3>All Entries (Most Recent First)</h3>
                  <div className="time-entries-list">
                    {timeEntries.length === 0 && (
                      <p className="empty">No entries recorded yet.</p>
                    )}
                    {timeEntries.map((e) => {
                      const proj = projects.find((p) => p.id === e.projectId);
                      const task = tasks.find((t) => t.id === e.taskId);
                      const dur = calculateEntryDuration(e);
                      return (
                        <div key={e.id} className="entry-item">
                          <div className="entry-main">
                            <div className="entry-title">
                              <span>{proj?.name ?? 'Unknown project'}</span>
                              <small>{task?.name ?? 'No task'}</small>
                            </div>
                            <div className="entry-time">
                              <span>
                                {new Date(e.startTime).toLocaleString()} -{' '}
                                {e.endTime
                                  ? new Date(e.endTime).toLocaleString()
                                  : '…'}
                              </span>
                              <strong>{formatDurationMs(dur)}</strong>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {activePage === 'settings' && (
              <div className="card">
                <h3>Settings</h3>
                <p className="section-subtext">
                  Settings page placeholder. In the future you can add profile
                  and app preferences here.
                </p>
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}

export default App;
