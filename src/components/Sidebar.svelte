<script>
  import { getMonthYearString, getDayLabel } from '../dateUtils.js';
  
  let { 
    entries = [], 
    activeEntryId = null, 
    currentView = 'editor', 
    onselectEntry, 
    oncreateEntry, 
    onchangeView, 
    oncloseSidebar 
  } = $props();
  
  let searchQuery = $state('');
  let selectedTag = $state('');
  
  // Extract and count unique tags
  let uniqueTags = $derived((() => {
    const tagsMap = {};
    entries.forEach(e => {
      if (e.tags && Array.isArray(e.tags)) {
        e.tags.forEach(tag => {
          const trimmed = tag.trim();
          if (trimmed) {
            tagsMap[trimmed] = (tagsMap[trimmed] || 0) + 1;
          }
        });
      }
    });
    return Object.entries(tagsMap)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  })());
  
  // Filter and group entries for timeline rendering
  let groupedEntries = $derived((() => {
    let list = [...entries];
    
    // Apply full-text search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(e => 
        (e.title && e.title.toLowerCase().includes(q)) ||
        (e.content && e.content.toLowerCase().includes(q)) ||
        (e.tags && e.tags.some(t => t.toLowerCase().includes(q)))
      );
    }
    
    // Apply tag filter
    if (selectedTag) {
      list = list.filter(e => e.tags && e.tags.includes(selectedTag));
    }
    
    // Group chronologically
    const groups = {};
    list.forEach(entry => {
      const monthYear = getMonthYearString(entry.date);
      if (!groups[monthYear]) {
        groups[monthYear] = [];
      }
      groups[monthYear].push(entry);
    });
    
    return Object.entries(groups).map(([monthYear, items]) => ({
      monthYear,
      items
    }));
  })());
  
  // Mood emoji helper
  const moodEmojis = {
    happy: '☀️',
    calm: '🍃',
    energized: '⚡',
    anxious: '🌫️',
    sad: '🌧️',
    tired: '🌙'
  };
  
  function getSnippet(content) {
    if (!content) return '';
    const clean = content.replace(/[#*`>_\-]/g, '').trim();
    return clean.length > 50 ? clean.substring(0, 47) + '...' : clean;
  }
  
  function handleEntrySelect(entry) {
    if (onselectEntry) onselectEntry({ entry });
    if (oncloseSidebar) oncloseSidebar();
  }
  
  function handleNewEntry() {
    if (oncreateEntry) oncreateEntry();
    if (oncloseSidebar) oncloseSidebar();
  }
  
  function toggleTag(tag) {
    if (selectedTag === tag) {
      selectedTag = '';
    } else {
      selectedTag = tag;
    }
  }
</script>

<div class="sidebar">
  <div class="brand">
    <span class="logo-icon">📔</span>
    <h1 class="logo-text">AuraJournal</h1>
  </div>
  
  <div class="nav-controls">
    <button 
      class="nav-tab" 
      class:active={currentView === 'editor'} 
      onclick={() => onchangeView && onchangeView({ view: 'editor' })}
    >
      ✏️ Journal
    </button>
    <button 
      class="nav-tab" 
      class:active={currentView === 'stats'} 
      onclick={() => onchangeView && onchangeView({ view: 'stats' })}
    >
      📊 Dashboard
    </button>
  </div>
  
  <button class="btn-primary new-entry-btn" onclick={handleNewEntry}>
    <span>✍️</span> New Journal Entry
  </button>
  
  <!-- Search Field -->
  <div class="search-box">
    <span class="search-icon">🔍</span>
    <input 
      type="text" 
      placeholder="Search thoughts, tags..." 
      bind:value={searchQuery} 
      aria-label="Search entries"
    />
    {#if searchQuery}
      <button class="clear-search" onclick={() => searchQuery = ''}>✕</button>
    {/if}
  </div>
  
  <!-- Tag Filters -->
  {#if uniqueTags.length > 0}
    <div class="tags-section">
      <span class="section-title">Tags</span>
      <div class="tags-cloud">
        {#each uniqueTags as tag}
          <button 
            class="tag-pill" 
            class:active={selectedTag === tag.name}
            onclick={() => toggleTag(tag.name)}
          >
            #{tag.name} <span class="tag-count">{tag.count}</span>
          </button>
        {/each}
      </div>
    </div>
  {/if}

  <!-- Journal Timeline -->
  <div class="timeline-container">
    <span class="section-title">Timeline</span>
    {#if groupedEntries.length === 0}
      <div class="empty-timeline">
        {#if searchQuery || selectedTag}
          No match for filters.
        {:else}
          Your journal is empty.
        {/if}
      </div>
    {:else}
      {#each groupedEntries as group}
        <div class="timeline-group">
          <div class="group-header">{group.monthYear}</div>
          <div class="group-items">
            {#each group.items as entry (entry.id)}
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <div 
                class="timeline-item" 
                class:active={activeEntryId === entry.id}
                onclick={() => handleEntrySelect(entry)}
              >
                <div class="item-meta">
                  <span class="item-date">
                    {getDayLabel(entry.date)}
                  </span>
                  <span class="item-mood" title={entry.mood}>
                    {moodEmojis[entry.mood || 'calm']}
                  </span>
                </div>
                <div class="item-content">
                  <h3 class="item-title">{entry.title || 'Untitled Entry'}</h3>
                  <p class="item-snippet">{getSnippet(entry.content)}</p>
                </div>
              </div>
            {/each}
          </div>
        </div>
      {/each}
    {/if}
  </div>
</div>

<style>
  .sidebar {
    display: flex;
    flex-direction: column;
    height: 100%;
    padding: 24px;
    gap: 20px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .logo-icon {
    font-size: 1.8rem;
  }

  .logo-text {
    font-size: 1.35rem;
    font-weight: 700;
    letter-spacing: -0.5px;
    background: var(--accent-gradient);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .nav-controls {
    display: flex;
    background: rgba(255, 255, 255, 0.03);
    padding: 4px;
    border-radius: var(--radius-sm);
    border: 1px solid var(--border-color);
  }

  .nav-tab {
    flex: 1;
    background: transparent;
    border: none;
    color: var(--text-secondary);
    padding: 8px;
    font-size: 0.9rem;
    border-radius: 6px;
    transition: all var(--transition-fast);
  }

  .nav-tab:hover {
    color: var(--text-primary);
  }

  .nav-tab.active {
    background: rgba(255, 255, 255, 0.08);
    color: var(--text-primary);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
  }

  .new-entry-btn {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    font-size: 0.95rem;
    padding: 12px;
    border-radius: var(--radius-sm);
  }

  .search-box {
    position: relative;
    display: flex;
    align-items: center;
  }

  .search-icon {
    position: absolute;
    left: 12px;
    color: var(--text-muted);
    font-size: 0.9rem;
  }

  .search-box input {
    width: 100%;
    padding-left: 36px;
    padding-right: 32px;
  }

  .clear-search {
    position: absolute;
    right: 12px;
    background: transparent;
    border: none;
    color: var(--text-muted);
    cursor: pointer;
    font-size: 0.8rem;
  }

  .clear-search:hover {
    color: var(--text-primary);
  }

  .section-title {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 8px;
    display: block;
  }

  .tags-section {
    display: flex;
    flex-direction: column;
  }

  .tags-cloud {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    max-height: 100px;
    overflow-y: auto;
    padding-right: 4px;
  }

  .tag-pill {
    font-size: 0.8rem;
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--border-color);
    color: var(--text-secondary);
    padding: 4px 8px;
    border-radius: 99px;
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .tag-pill:hover {
    background: rgba(255, 255, 255, 0.08);
    border-color: var(--border-hover);
    color: var(--text-primary);
  }

  .tag-pill.active {
    background: var(--accent-gradient);
    border-color: transparent;
    color: #fff;
  }

  .tag-count {
    font-size: 0.7rem;
    background: rgba(255, 255, 255, 0.1);
    padding: 1px 5px;
    border-radius: 10px;
    line-height: 1;
  }

  .timeline-container {
    flex: 1;
    overflow-y: auto;
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding-right: 4px;
  }

  .empty-timeline {
    text-align: center;
    padding: 30px 10px;
    color: var(--text-muted);
    font-size: 0.9rem;
    border: 1px dashed var(--border-color);
    border-radius: var(--radius-sm);
  }

  .timeline-group {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .group-header {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--text-secondary);
    background: rgba(255, 255, 255, 0.02);
    padding: 4px 8px;
    border-radius: 4px;
    border-left: 2px solid var(--accent-primary);
  }

  .group-items {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .timeline-item {
    background: rgba(255, 255, 255, 0.01);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-sm);
    padding: 10px 12px;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    gap: 6px;
    transition: all var(--transition-fast);
  }

  .timeline-item:hover {
    background: rgba(255, 255, 255, 0.03);
    border-color: var(--border-hover);
    transform: translateX(2px);
  }

  .timeline-item.active {
    background: rgba(255, 255, 255, 0.04);
    border-color: var(--border-active);
    box-shadow: 0 0 10px var(--accent-glow);
  }

  .item-meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }

  .item-date {
    font-size: 0.75rem;
    color: var(--text-muted);
    font-weight: 500;
  }

  .item-mood {
    font-size: 0.9rem;
  }

  .item-content {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .item-title {
    font-size: 0.9rem;
    font-weight: 600;
    color: var(--text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .item-snippet {
    font-size: 0.78rem;
    color: var(--text-secondary);
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    line-height: 1.4;
  }
</style>
