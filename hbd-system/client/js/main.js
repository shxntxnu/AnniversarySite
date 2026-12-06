import { api } from './api.js';
import { state } from './state.js';
import { renderLoginView } from './components/authView.js';
import { renderStatsHeader } from './components/statsHeader.js';
import { renderOnThisDay } from './components/onThisDay.js';
import { renderTimelineView } from './components/timelineView.js';
import { openMemoryDetail } from './components/memoryDetail.js';
import { openMemoryModal } from './components/memoryModal.js';
import { renderBirthdaySection } from './components/birthdayLock.js';
import { openSettingsModal } from './components/settingsModal.js';
import { showToast } from './components/toast.js';

const appEl = document.getElementById('app');

async function initApp() {
  if (window.HBD_CONFIG?.staticSite) {
    await initStaticSite();
    return;
  }

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.has('spotify_connected')) {
    showToast('Spotify connected successfully! 🎶', 'success');
    window.history.replaceState({}, document.title, window.location.pathname);
  } else if (urlParams.has('spotify_error')) {
    showToast(`Spotify connection error: ${urlParams.get('spotify_error')}`, 'error');
    window.history.replaceState({}, document.title, window.location.pathname);
  }

  try {
    const res = await api.getMe();
    if (res.success && res.user) {
      state.set({
        isAuthenticated: true,
        user: res.user,
        personalConfig: res.personal
      });
      await loadDashboard();
      return;
    }
  } catch (err) {
    // Not authenticated, show login form.
  }

  showLogin();
}

async function initStaticSite() {
  try {
    const response = await fetch(new URL('../data/site-data.json', import.meta.url));
    if (!response.ok) {
      throw new Error(`Could not load static memories (${response.status}).`);
    }

    const siteData = await response.json();
    if (!Array.isArray(siteData.memories)) {
      throw new Error('The static memory data is invalid.');
    }

    const memories = [...siteData.memories].sort((a, b) => a.date.localeCompare(b.date));
    state.set({
      isAuthenticated: true,
      user: { username: 'visitor', role: 'viewer' },
      personalConfig: siteData.personalConfig || {},
      memories
    });

    renderStaticDashboard(memories);
  } catch (error) {
    console.error('Static site initialization failed:', error);
    appEl.innerHTML = `
      <div class="container" style="padding: 48px 20px; text-align: center;">
        <h1 class="hero-title">Our memories are unavailable</h1>
        <p style="color: var(--ink-soft);">Please try again later or contact the site owner.</p>
      </div>
    `;
  }
}

function renderStaticDashboard(memories) {
  appEl.innerHTML = `
    <div class="container">
      <div id="stats-slot"></div>
      <div id="birthday-slot"></div>
      <div id="on-this-day-slot"></div>
      <div id="timeline-slot"></div>
    </div>
  `;

  const statsSlot = document.getElementById('stats-slot');
  const birthdaySlot = document.getElementById('birthday-slot');
  const onThisDaySlot = document.getElementById('on-this-day-slot');
  const timelineSlot = document.getElementById('timeline-slot');
  renderStatsHeader(statsSlot, {});
  renderBirthdaySection(birthdaySlot);

  const today = new Date();
  const onThisDayMemories = memories.filter((memory) => {
    const [, month, day] = memory.date.split('-').map(Number);
    return month === today.getMonth() + 1 && day === today.getDate();
  });
  state.set({ onThisDayMemories });
  renderOnThisDay(onThisDaySlot, onThisDayMemories, handleSelectMemory);
  renderTimelineView(timelineSlot, memories, handleSelectMemory);
}

function showLogin() {
  state.set({ isAuthenticated: false, user: null });
  renderLoginView(appEl, async () => {
    const meRes = await api.getMe();
    state.set({
      isAuthenticated: true,
      user: meRes.user,
      personalConfig: meRes.personal
    });
    await loadDashboard();
  });
}

async function loadDashboard() {
  const user = state.get().user;
  const isAdmin = user?.role === 'admin';

  appEl.innerHTML = `
    <div class="container">
      <div id="stats-slot"></div>
      <div id="birthday-slot"></div>
      <div id="on-this-day-slot"></div>
      <div id="timeline-slot"></div>
    </div>
    ${
      isAdmin
        ? `<button id="fab-add-btn" class="fab-add" title="Add Memory">
            <span>+</span> <span>Add Memory</span>
          </button>`
        : ''
    }
  `;

  if (isAdmin) {
    appEl.querySelector('#fab-add-btn')?.addEventListener('click', handleAddMemory);
  }

  await refreshMemoriesAndStats();
}

async function refreshMemoriesAndStats() {
  const statsSlot = document.getElementById('stats-slot');
  const birthdaySlot = document.getElementById('birthday-slot');
  const onThisDaySlot = document.getElementById('on-this-day-slot');
  const timelineSlot = document.getElementById('timeline-slot');
  if (!statsSlot) return;

  renderStatsHeader(statsSlot, {
    onAddMemory: handleAddMemory,
    onLogout: handleLogout
  });
  renderBirthdaySection(birthdaySlot);

  try {
    const [memoriesRes, otdRes] = await Promise.all([
      api.getMemories('asc'),
      api.getOnThisDay()
    ]);
    const memories = memoriesRes.data || [];
    const otdMemories = otdRes.data || [];
    state.set({ memories, onThisDayMemories: otdMemories });
    renderOnThisDay(onThisDaySlot, otdMemories, handleSelectMemory);
    renderTimelineView(timelineSlot, memories, handleSelectMemory);
  } catch (err) {
    timelineSlot.innerHTML = `
      <div style="text-align: center; padding: 40px; color: var(--rose-dark);">
        <p>Could not load memories. Please verify your connection.</p>
      </div>
    `;
  }
}

function handleSelectMemory(memory) {
  openMemoryDetail(memory, {
    onEdit: (mem) => openMemoryModal(mem, () => refreshMemoriesAndStats()),
    onDelete: async (id) => {
      try {
        await api.deleteMemory(id);
        showToast('Memory deleted', 'info');
        await refreshMemoriesAndStats();
      } catch (err) {
        showToast('Failed to delete memory', 'error');
      }
    }
  });
}

function handleAddMemory() {
  openMemoryModal(null, () => refreshMemoriesAndStats());
}

function handleOpenSettings() {
  openSettingsModal(() => refreshMemoriesAndStats());
}

async function handleLogout() {
  try {
    await api.logout();
    showToast('Signed out. See you soon ❤️');
  } catch (e) {
    // Ignore logout request failures and return to the login form.
  }
  showLogin();
}

window.addEventListener('focus', () => {
  if (!window.HBD_CONFIG?.staticSite && state.get().isAuthenticated) {
    const statsSlot = document.getElementById('stats-slot');
    const birthdaySlot = document.getElementById('birthday-slot');
    if (statsSlot) {
      renderStatsHeader(statsSlot, {
        onAddMemory: handleAddMemory,
        onOpenSettings: handleOpenSettings,
        onLogout: handleLogout
      });
    }
    if (birthdaySlot) {
      renderBirthdaySection(birthdaySlot);
    }
  }
});

window.addEventListener('session-expired', () => {
  showToast('Session expired, please sign in again', 'error');
  showLogin();
});

initApp();
