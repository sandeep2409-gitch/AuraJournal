<script>
  import { onMount } from 'svelte';
  import { getAllEntries, saveEntry as dbSaveEntry, deleteEntry as dbDeleteEntry } from './db.js';
  import Sidebar from './components/Sidebar.svelte';
  import JournalEditor from './components/JournalEditor.svelte';
  import StatsPanel from './components/StatsPanel.svelte';
  import CalendarView from './components/CalendarView.svelte';
  import Toast from './components/Toast.svelte';
  import { showToast } from './toastStore.js';
  import { getTodayDateString, getReadableDate } from './dateUtils.js';
  
  let entries = $state([]);
  let activeEntryId = $state(null);
  let currentView = $state('editor'); // 'editor' or 'stats'
  let isSidebarOpen = $state(false);
  
  // Find currently active entry using state reactivity
  let activeEntry = $derived(entries.find(e => e.id === activeEntryId) || null);
  
  onMount(async () => {
    await refreshEntries();
    // Select the first entry automatically if available
    if (entries.length > 0) {
      activeEntryId = entries[0].id;
    } else {
      // Create first initial entry automatically for new users
      await handleCreateEntry();
    }
  });
  
  // Refreshes local state list from IndexedDB
  async function refreshEntries() {
    try {
      entries = await getAllEntries();
    } catch (err) {
      console.error(err);
      showToast("Failed to retrieve local entries from database.", "error");
    }
  }
  
  // Handles entry savings
  async function handleSaveEntry({ entry }) {
    try {
      await dbSaveEntry(entry);
      
      const idx = entries.findIndex(e => e.id === entry.id);
      if (idx !== -1) {
        entries[idx] = entry;
      } else {
        await refreshEntries();
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to autosave entry locally.", "error");
    }
  }
  
  // Handles entry deletion
  async function handleDeleteEntry({ id }) {
    try {
      await dbDeleteEntry(id);
      showToast("Entry deleted successfully.", "info");
      
      entries = entries.filter(e => e.id !== id);
      
      if (activeEntryId === id) {
        if (entries.length > 0) {
          activeEntryId = entries[0].id;
        } else {
          // If no entries left, create an empty draft
          await handleCreateEntry();
        }
      }
    } catch (err) {
      console.error(err);
      showToast("Failed to delete entry.", "error");
    }
  }
  
  // Handles new entry creations
  async function handleCreateEntry(customDateStr = null) {
    const dateStr = customDateStr || getTodayDateString();
    const newEntry = {
      id: 'journal_' + Date.now() + '_' + Math.random().toString(36).substring(2, 9),
      title: 'Untitled Reflection',
      content: '',
      date: dateStr,
      timestamp: Date.now(),
      mood: 'calm',
      tags: []
    };
    
    try {
      await dbSaveEntry(newEntry);
      entries = [newEntry, ...entries];
      activeEntryId = newEntry.id;
      currentView = 'editor';
      
      const readableDate = getReadableDate(dateStr);
      showToast(`Created new entry for ${readableDate}`, "success");
    } catch (err) {
      console.error(err);
      showToast("Failed to create new journal entry.", "error");
    }
  }
  
  // Handles timeline selection
  function handleSelectEntry({ entry }) {
    activeEntryId = entry.id;
    currentView = 'editor';
  }
  
  // Handles calendar date selections
  async function handleCalendarSelectDate({ dateStr, entry }) {
    if (entry) {
      activeEntryId = entry.id;
      currentView = 'editor';
    } else {
      // Create new entry for that date
      await handleCreateEntry(dateStr);
    }
  }
  
  // Handles view switching
  function handleChangeView({ view }) {
    currentView = view;
  }
</script>

<main class="app-layout">
  <!-- Mobile Header Bar -->
  <header class="mobile-header">
    <button class="hamburger-btn" onclick={() => isSidebarOpen = !isSidebarOpen} aria-label="Toggle navigation">
      ☰
    </button>
    <span class="mobile-logo">📔 AuraJournal</span>
    <button class="stats-btn" onclick={() => currentView = currentView === 'stats' ? 'editor' : 'stats'} aria-label="Toggle view">
      {currentView === 'stats' ? '✏️' : '📊'}
    </button>
  </header>

  <!-- Sidebar Column (Left) -->
  <div class="sidebar-wrapper" class:open={isSidebarOpen}>
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="mobile-backdrop" onclick={() => isSidebarOpen = false}></div>
    <Sidebar 
      {entries} 
      {activeEntryId} 
      {currentView}
      onselectEntry={handleSelectEntry}
      oncreateEntry={() => handleCreateEntry()}
      onchangeView={handleChangeView}
      oncloseSidebar={() => isSidebarOpen = false}
    />
  </div>

  <!-- Workspace Column (Center) -->
  <div class="main-content-wrapper">
    <div class="content-panel glass-panel">
      {#if currentView === 'editor'}
        {#if activeEntry}
          <JournalEditor 
            entry={activeEntry} 
            onsaveEntry={handleSaveEntry} 
            ondeleteEntry={handleDeleteEntry}
          />
        {:else}
          <div class="empty-state">
            <span class="empty-icon">📔</span>
            <h2>Welcome to AuraJournal</h2>
            <p>Select a past reflection or create a new one to start writing.</p>
            <button class="btn-primary" onclick={() => handleCreateEntry()}>Create First Entry</button>
          </div>
        {/if}
      {:else if currentView === 'stats'}
        <StatsPanel {entries} ondataImported={refreshEntries} />
      {/if}
    </div>
  </div>

  <!-- Widget Column (Right - Desktop Only) -->
  <div class="right-panel-wrapper desktop-only">
    <CalendarView 
      {entries} 
      selectedDateStr={activeEntry ? activeEntry.date : ''}
      onselectDate={handleCalendarSelectDate}
    />
    
    <div class="helpful-tips glass-panel">
      <h3>Self-Reflection Prompts</h3>
      <ul>
        <li>✨ Write down 3 things you are grateful for today.</li>
        <li>✏️ Describe your current state of mind in just one sentence.</li>
        <li>🌱 What was the most challenging part of your day, and what did you learn?</li>
        <li>🔮 What are you looking forward to tomorrow?</li>
      </ul>
    </div>
  </div>
</main>

<Toast />

<style>
  .app-layout {
    display: grid;
    grid-template-columns: 320px 1fr 300px;
    height: 100vh;
    width: 100vw;
    background: transparent;
    overflow: hidden;
  }

  .sidebar-wrapper {
    grid-column: 1;
    border-right: 1px solid var(--border-color);
    background: rgba(10, 11, 16, 0.45);
    backdrop-filter: var(--glass-blur);
    -webkit-backdrop-filter: var(--glass-blur);
    height: 100%;
    overflow: hidden;
    z-index: 100;
  }

  .main-content-wrapper {
    grid-column: 2;
    padding: 24px;
    height: 100%;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
  }

  .content-panel {
    flex: 1;
    padding: 24px;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background: var(--bg-secondary);
  }

  .right-panel-wrapper {
    grid-column: 3;
    border-left: 1px solid var(--border-color);
    background: rgba(10, 11, 16, 0.25);
    padding: 24px;
    display: flex;
    flex-direction: column;
    gap: 20px;
    height: 100%;
    overflow-y: auto;
  }

  .helpful-tips {
    background: var(--bg-surface);
    padding: 20px;
    border-radius: var(--radius-md);
  }

  .helpful-tips h3 {
    font-size: 0.95rem;
    font-weight: 600;
    margin-bottom: 14px;
    color: var(--text-primary);
  }

  .helpful-tips ul {
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .helpful-tips li {
    font-size: 0.82rem;
    line-height: 1.5;
    color: var(--text-secondary);
  }

  .empty-state {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    text-align: center;
    max-width: 400px;
    margin: 0 auto;
  }

  .empty-icon {
    font-size: 4rem;
  }

  .empty-state h2 {
    font-size: 1.5rem;
    font-weight: 600;
  }

  .empty-state p {
    font-size: 0.95rem;
    color: var(--text-secondary);
    line-height: 1.5;
  }

  .mobile-header {
    display: none;
  }

  /* Responsive layouts */
  @media (max-width: 1023px) {
    .app-layout {
      grid-template-columns: 1fr;
      padding-top: 56px; /* Header spacing */
    }

    .desktop-only {
      display: none !important;
    }

    .mobile-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 56px;
      background: var(--bg-primary);
      border-bottom: 1px solid var(--border-color);
      padding: 0 16px;
      z-index: 200;
      backdrop-filter: var(--glass-blur);
      -webkit-backdrop-filter: var(--glass-blur);
    }

    .hamburger-btn, .stats-btn {
      background: transparent;
      border: none;
      color: var(--text-primary);
      font-size: 1.5rem;
      cursor: pointer;
    }

    .stats-btn {
      font-size: 1.25rem;
    }

    .mobile-logo {
      font-size: 1.05rem;
      font-weight: 700;
      background: var(--accent-gradient);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }

    .sidebar-wrapper {
      position: fixed;
      top: 0;
      left: 0;
      bottom: 0;
      width: 290px;
      transform: translateX(-100%);
      transition: transform var(--transition-normal);
      z-index: 300;
    }

    .sidebar-wrapper.open {
      transform: translateX(0);
    }

    .mobile-backdrop {
      display: none;
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.6);
      backdrop-filter: blur(4px);
      -webkit-backdrop-filter: blur(4px);
      z-index: -1;
    }

    .sidebar-wrapper.open .mobile-backdrop {
      display: block;
    }

    .main-content-wrapper {
      padding: 16px;
    }

    .content-panel {
      padding: 16px;
    }
  }
</style>
