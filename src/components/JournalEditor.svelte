<script>
  import { tick } from 'svelte';
  import { showToast } from '../toastStore.js';
  import { getTodayDateString } from '../dateUtils.js';
  
  let { entry = null, onsaveEntry, ondeleteEntry } = $props();
  
  // Local bindings as states
  let title = $state('');
  let date = $state('');
  let content = $state('');
  let mood = $state('calm');
  let tags = $state([]);
  let newTagInput = $state('');
  
  let isLoaded = $state(false);
  let saveStatus = $state('saved'); // 'saved', 'saving', 'error'
  let activeTab = $state('write'); // 'write', 'preview', 'split' (desktop)
  let textareaElement = $state(null);
  let autosaveTimer;
  let lastEntryId = $state(null);
  
  // Effect 1: Synchronize local states when the active entry prop changes
  $effect(() => {
    if (entry && entry.id !== lastEntryId) {
      lastEntryId = entry.id;
      isLoaded = false;
      clearTimeout(autosaveTimer);
      
      title = entry.title || '';
      date = entry.date || getTodayDateString();
      content = entry.content || '';
      mood = entry.mood || 'calm';
      tags = Array.isArray(entry.tags) ? [...entry.tags] : [];
      saveStatus = 'saved';
      
      tick().then(() => {
        isLoaded = true;
      });
    }
  });
  
  // Effect 2: Debounced autosave whenever any local state is modified by the user
  $effect(() => {
    // Track dependencies to trigger this effect on changes
    const currentTitle = title;
    const currentContent = content;
    const currentDate = date;
    const currentMood = mood;
    const currentTags = tags;
    
    if (isLoaded) {
      saveStatus = 'saving';
      clearTimeout(autosaveTimer);
      autosaveTimer = setTimeout(() => {
        if (onsaveEntry) {
          onsaveEntry({
            entry: {
              ...entry,
              title: currentTitle.trim(),
              content: currentContent,
              date: currentDate,
              mood: currentMood,
              tags: currentTags
            }
          });
        }
        saveStatus = 'saved';
      }, 800);
    }
    
    return () => {
      clearTimeout(autosaveTimer);
    };
  });
  
  // Formatting helper
  function insertFormat(prefix, suffix = '') {
    if (!textareaElement) return;
    const start = textareaElement.selectionStart;
    const end = textareaElement.selectionEnd;
    const selection = content.substring(start, end);
    const replacement = prefix + selection + suffix;
    
    content = content.substring(0, start) + replacement + content.substring(end);
    
    // Put cursor back on text
    tick().then(() => {
      textareaElement.focus();
      const newCursorPos = start + prefix.length + selection.length + suffix.length;
      textareaElement.setSelectionRange(newCursorPos, newCursorPos);
    });
  }
  
  // Tag manager
  function addTag() {
    const cleanTag = newTagInput.trim().toLowerCase().replace(/#/g, '');
    if (cleanTag && !tags.includes(cleanTag)) {
      tags = [...tags, cleanTag];
      newTagInput = '';
    }
  }
  
  function removeTag(tagToRemove) {
    tags = tags.filter(t => t !== tagToRemove);
  }
  
  function handleTagKeydown(event) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addTag();
    }
  }
  
  // Delete handler
  function handleDelete() {
    if (confirm("Are you sure you want to delete this journal entry? This action is permanent.")) {
      clearTimeout(autosaveTimer);
      if (ondeleteEntry && entry) {
        ondeleteEntry({ id: entry.id });
      }
    }
  }
  
  // Markdown parser
  function parseMarkdown(md) {
    if (!md) return '<p class="empty-preview">Start typing to see markdown preview...</p>';
    
    // 1. Escape HTML
    let html = md
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
      
    // 2. Headings
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>');
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>');
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>');
    
    // 3. Blockquotes
    html = html.replace(/^\> (.*$)/gim, '<blockquote>$1</blockquote>');
    
    // 4. Code Blocks
    html = html.replace(/```([\s\S]*?)```/gm, '<pre><code>$1</code></pre>');
    
    // 5. Inline Code
    html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
    
    // 6. Bold
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    
    // 7. Italic
    html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
    html = html.replace(/_([^_]+)_/g, '<em>$1</em>');
    
    // 8. Links
    html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    
    // 9. Bullet list formatting
    const lines = html.split('\n');
    let inList = false;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith('- ') || line.startsWith('* ')) {
        const content = line.substring(2);
        if (!inList) {
          lines[i] = '<ul><li>' + content + '</li>';
          inList = true;
        } else {
          lines[i] = '<li>' + content + '</li>';
        }
      } else {
        if (inList) {
          lines[i-1] = lines[i-1] + '</ul>';
          inList = false;
        }
      }
    }
    if (inList) {
      lines[lines.length - 1] = lines[lines.length - 1] + '</ul>';
    }
    html = lines.join('\n');
    
    // 10. Paragraph breaks
    html = html.replace(/\n\n/g, '<br/><br/>');
    
    return html;
  }
  
  // Word & Character count
  let charCount = $derived(content.length);
  let wordCount = $derived(content.trim().split(/\s+/).filter(Boolean).length);
  let readTime = $derived(Math.max(1, Math.ceil(wordCount / 200))); // 200 wpm
  
  // Mood descriptors
  const moodsConfig = [
    { key: 'happy', label: 'Happy', emoji: '☀️' },
    { key: 'calm', label: 'Calm', emoji: '🍃' },
    { key: 'energized', label: 'Energized', emoji: '⚡' },
    { key: 'anxious', label: 'Anxious', emoji: '🌫️' },
    { key: 'sad', label: 'Sad', emoji: '🌧️' },
    { key: 'tired', label: 'Tired', emoji: '🌙' }
  ];
</script>

<div class="editor-container" style="--active-mood-color: var(--mood-{mood})">
  <!-- Top Bar -->
  <div class="editor-header">
    <div class="title-section">
      <input 
        type="text" 
        class="entry-title-input" 
        placeholder="Name your thought..." 
        bind:value={title} 
        aria-label="Entry title"
      />
      <input 
        type="date" 
        class="entry-date-input" 
        bind:value={date} 
        aria-label="Entry date"
      />
    </div>
    
    <div class="sync-status">
      {#if saveStatus === 'saving'}
        <span class="status-dot pulsing orange"></span>
        <span class="status-text">Saving...</span>
      {:else if saveStatus === 'saved'}
        <span class="status-dot pulsing green"></span>
        <span class="status-text">Saved Offline</span>
      {:else}
        <span class="status-dot red"></span>
        <span class="status-text">Error saving</span>
      {/if}
      <button class="delete-btn" onclick={handleDelete} title="Delete Entry">🗑️</button>
    </div>
  </div>
  
  <!-- Mood Selector -->
  <div class="mood-selector-container">
    <span class="meta-label">Current Mood:</span>
    <div class="mood-buttons">
      {#each moodsConfig as m}
        <button 
          class="mood-btn" 
          class:active={mood === m.key}
          style="--mood-btn-color: var(--mood-{m.key})"
          onclick={() => { mood = m.key; }}
        >
          <span class="mood-emoji">{m.emoji}</span>
          <span class="mood-lbl">{m.label}</span>
        </button>
      {/each}
    </div>
  </div>
  
  <!-- Tags Input -->
  <div class="tags-editor">
    <span class="meta-label">Tags:</span>
    <div class="tags-list">
      {#each tags as tag}
        <span class="tag-pill">
          #{tag}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <span class="remove-tag" onclick={() => removeTag(tag)}>✕</span>
        </span>
      {/each}
      <input 
        type="text" 
        placeholder="Add tag + Enter" 
        class="tag-input"
        bind:value={newTagInput}
        onkeydown={handleTagKeydown}
        onblur={addTag}
      />
    </div>
  </div>

  <!-- Writing Area Tabs -->
  <div class="tabs-toolbar">
    <div class="view-tabs">
      <button class="tab-btn" class:active={activeTab === 'write'} onclick={() => activeTab = 'write'}>
        📝 Write
      </button>
      <button class="tab-btn" class:active={activeTab === 'preview'} onclick={() => activeTab = 'preview'}>
        👁️ Preview
      </button>
      <button class="tab-btn desktop-only" class:active={activeTab === 'split'} onclick={() => activeTab = 'split'}>
        🥞 Split View
      </button>
    </div>
    
    <!-- Markdown Formatting Toolbar -->
    {#if activeTab === 'write' || activeTab === 'split'}
      <div class="formatting-toolbar">
        <button onclick={() => insertFormat('**', '**')} title="Bold" class="format-btn"><b>B</b></button>
        <button onclick={() => insertFormat('*', '*')} title="Italic" class="format-btn"><i>I</i></button>
        <button onclick={() => insertFormat('# ')} title="Heading 1" class="format-btn">H1</button>
        <button onclick={() => insertFormat('## ')} title="Heading 2" class="format-btn">H2</button>
        <button onclick={() => insertFormat('> ')} title="Blockquote" class="format-btn">”</button>
        <button onclick={() => insertFormat('- ')} title="Bullet List" class="format-btn">•</button>
        <button onclick={() => insertFormat('[', '](url)')} title="Link" class="format-btn">🔗</button>
        <button onclick={() => insertFormat('```\n', '\n```')} title="Code Block" class="format-btn">&lt;&gt;</button>
      </div>
    {/if}
  </div>

  <!-- Main Workspace -->
  <div class="workspace-layout" class:split-mode={activeTab === 'split'}>
    <!-- Text Editor -->
    {#if activeTab === 'write' || activeTab === 'split'}
      <div class="editor-pane">
        <textarea
          bind:this={textareaElement}
          bind:value={content}
          placeholder="What's on your mind? Spill your thoughts here (Markdown supported)..."
          aria-label="Journal entry content"
        ></textarea>
      </div>
    {/if}

    <!-- Live Preview -->
    {#if activeTab === 'preview' || activeTab === 'split'}
      <div class="preview-pane">
        <div class="markdown-preview">
          {@html parseMarkdown(content)}
        </div>
      </div>
    {/if}
  </div>

  <!-- Footer Metrics -->
  <div class="editor-footer">
    <div class="metrics">
      <span>{wordCount} words</span>
      <span class="separator">|</span>
      <span>{charCount} characters</span>
      <span class="separator">|</span>
      <span>⏱️ {readTime} min read</span>
    </div>
  </div>
</div>

<style>
  .editor-container {
    display: flex;
    flex-direction: column;
    height: 100%;
    gap: 16px;
    padding: 4px;
    border-radius: var(--radius-md);
    background: transparent;
  }

  /* Top Header */
  .editor-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    flex-wrap: wrap;
  }

  .title-section {
    display: flex;
    gap: 12px;
    flex: 1;
    min-width: 280px;
  }

  .entry-title-input {
    flex: 1;
    font-size: 1.25rem;
    font-weight: 700;
    background: transparent;
    border: none;
    border-bottom: 2px solid var(--border-color);
    border-radius: 0;
    padding: 4px 0;
    color: var(--text-primary);
  }

  .entry-title-input:focus {
    border-color: var(--active-mood-color);
    box-shadow: none;
    background: transparent;
  }

  .entry-date-input {
    font-size: 0.95rem;
    background: rgba(255, 255, 255, 0.03);
    border: 1px solid var(--border-color);
    padding: 6px 12px;
    border-radius: var(--radius-sm);
  }

  .sync-status {
    display: flex;
    align-items: center;
    gap: 8px;
    background: rgba(255, 255, 255, 0.02);
    border: 1px solid var(--border-color);
    padding: 6px 12px;
    border-radius: 99px;
  }

  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
  }

  .status-dot.green {
    background-color: var(--color-success);
    box-shadow: 0 0 8px var(--color-success);
  }

  .status-dot.orange {
    background-color: #ff9800;
    box-shadow: 0 0 8px #ff9800;
  }

  .status-dot.red {
    background-color: #f44336;
  }

  .pulsing {
    animation: pulse 2s infinite;
  }

  @keyframes pulse {
    0% { transform: scale(0.95); opacity: 0.5; }
    50% { transform: scale(1.1); opacity: 1; }
    100% { transform: scale(0.95); opacity: 0.5; }
  }

  .status-text {
    font-size: 0.78rem;
    color: var(--text-secondary);
    font-weight: 500;
  }

  .delete-btn {
    background: transparent;
    border: none;
    cursor: pointer;
    font-size: 1rem;
    margin-left: 8px;
    padding: 2px;
    border-radius: 4px;
    transition: all var(--transition-fast);
  }

  .delete-btn:hover {
    background: rgba(244, 67, 54, 0.15);
    transform: scale(1.1);
  }

  /* Meta Details */
  .meta-label {
    font-size: 0.78rem;
    font-weight: 600;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.5px;
    align-self: center;
    min-width: 90px;
  }

  /* Mood picker */
  .mood-selector-container {
    display: flex;
    gap: 12px;
    align-items: center;
    flex-wrap: wrap;
  }

  .mood-buttons {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .mood-btn {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 0.82rem;
    background: rgba(255, 255, 255, 0.02);
    border: 1px solid var(--border-color);
    color: var(--text-secondary);
    padding: 6px 12px;
    border-radius: 99px;
    transition: all var(--transition-fast);
  }

  .mood-btn:hover {
    background: rgba(255, 255, 255, 0.06);
    border-color: var(--mood-btn-color);
    color: var(--text-primary);
  }

  .mood-btn.active {
    background: rgba(255, 255, 255, 0.08);
    border-color: var(--mood-btn-color);
    box-shadow: 0 0 10px rgba(255, 255, 255, 0.05);
    color: var(--text-primary);
    font-weight: 600;
  }

  /* Tags Edit block */
  .tags-editor {
    display: flex;
    gap: 12px;
    align-items: center;
  }

  .tags-list {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    align-items: center;
    flex: 1;
  }

  .tag-pill {
    font-size: 0.8rem;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--border-color);
    color: var(--text-secondary);
    padding: 4px 10px;
    border-radius: 99px;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .remove-tag {
    cursor: pointer;
    font-size: 0.75rem;
    color: var(--text-muted);
  }

  .remove-tag:hover {
    color: var(--text-primary);
  }

  .tag-input {
    background: transparent;
    border: none;
    border-bottom: 1px dashed var(--border-color);
    padding: 2px 4px;
    border-radius: 0;
    max-width: 130px;
    font-size: 0.8rem;
  }

  .tag-input:focus {
    background: transparent;
    box-shadow: none;
    border-color: var(--active-mood-color);
  }

  /* Toolbars and Tabs */
  .tabs-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid var(--border-color);
    padding-bottom: 8px;
    gap: 12px;
    flex-wrap: wrap;
  }

  .view-tabs {
    display: flex;
    background: rgba(255, 255, 255, 0.03);
    padding: 3px;
    border-radius: 6px;
    border: 1px solid var(--border-color);
  }

  .tab-btn {
    background: transparent;
    border: none;
    color: var(--text-secondary);
    padding: 6px 12px;
    font-size: 0.82rem;
    border-radius: 4px;
  }

  .tab-btn.active {
    background: rgba(255, 255, 255, 0.08);
    color: var(--text-primary);
  }

  .formatting-toolbar {
    display: flex;
    gap: 4px;
  }

  .format-btn {
    background: rgba(255, 255, 255, 0.02);
    border: 1px solid var(--border-color);
    color: var(--text-secondary);
    border-radius: 4px;
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 0.82rem;
  }

  .format-btn:hover {
    background: rgba(255, 255, 255, 0.08);
    color: var(--text-primary);
    border-color: var(--border-hover);
  }

  /* Workspace Panes */
  .workspace-layout {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-height: 250px;
    background: rgba(255, 255, 255, 0.02);
    border: 1px solid var(--border-color);
    border-radius: var(--radius-md);
    overflow: hidden;
  }

  .workspace-layout.split-mode {
    flex-direction: row;
  }

  .editor-pane, .preview-pane {
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
  }

  .editor-pane textarea {
    flex: 1;
    width: 100%;
    resize: none;
    border: none;
    background: transparent;
    padding: 20px;
    font-family: inherit;
    font-size: 1.02rem;
    line-height: 1.6;
    color: var(--text-primary);
  }

  .editor-pane textarea:focus {
    box-shadow: none;
    background: transparent;
  }

  .preview-pane {
    padding: 20px;
    overflow-y: auto;
    border-left: 1px solid transparent;
  }

  .split-mode .preview-pane {
    border-left: 1px solid var(--border-color);
    background: rgba(255, 255, 255, 0.01);
  }

  /* Metrics Footer */
  .editor-footer {
    display: flex;
    justify-content: flex-end;
    font-size: 0.78rem;
    color: var(--text-muted);
  }

  .metrics {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .separator {
    opacity: 0.3;
  }

  /* Desktop Grid Settings */
  @media (max-width: 768px) {
    .desktop-only {
      display: none !important;
    }
  }

  :global(.empty-preview) {
    color: var(--text-muted);
    font-style: italic;
    font-size: 0.95rem;
  }
</style>
