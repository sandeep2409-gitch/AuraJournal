<script>
  import { showToast } from '../toastStore.js';
  import { saveEntry } from '../db.js';
  import { getTodayDateString, formatDateISO } from '../dateUtils.js';
  
  let { entries = [], ondataImported } = $props();
  
  let fileInput = $state(null);
  
  // Basic metrics
  let totalEntries = $derived(entries.length);
  
  let totalWords = $derived(entries.reduce((acc, entry) => {
    const text = entry.content || '';
    const words = text.trim().split(/\s+/).filter(Boolean).length;
    return acc + words;
  }, 0));
  
  let avgWords = $derived(totalEntries > 0 ? Math.round(totalWords / totalEntries) : 0);
  
  // Mood tracking configuration
  const moodLabels = {
    happy: 'Happy ☀️',
    calm: 'Calm 🍃',
    energized: 'Energized ⚡',
    anxious: 'Anxious 🌫️',
    sad: 'Sad 🌧️',
    tired: 'Tired 🌙'
  };
  
  const moodColors = {
    happy: 'var(--mood-happy)',
    calm: 'var(--mood-calm)',
    energized: 'var(--mood-energized)',
    anxious: 'var(--mood-anxious)',
    sad: 'var(--mood-sad)',
    tired: 'var(--mood-tired)'
  };
  
  let moodCounts = $derived(entries.reduce((acc, entry) => {
    const m = entry.mood || 'calm';
    acc[m] = (acc[m] || 0) + 1;
    return acc;
  }, {}));
  
  let moodPercentages = $derived(Object.entries(moodLabels).map(([moodKey, label]) => {
    const count = moodCounts[moodKey] || 0;
    const percentage = totalEntries > 0 ? Math.round((count / totalEntries) * 100) : 0;
    return {
      key: moodKey,
      label,
      count,
      percentage,
      color: moodColors[moodKey]
    };
  }).filter(item => item.count > 0).sort((a, b) => b.count - a.count));
  
  // SVG Donut Slices mapping
  let donutSlices = $derived((() => {
    let accumulatedPercent = 0;
    const circ = 2 * Math.PI * 40; // ~251.327
    
    return moodPercentages.map(slice => {
      const dasharray = `${(slice.percentage * circ) / 100} ${circ}`;
      const dashoffset = -((accumulatedPercent * circ) / 100);
      accumulatedPercent += slice.percentage;
      return {
        ...slice,
        dasharray,
        dashoffset
      };
    });
  })());
  
  // Streak computations
  let streaks = $derived((() => {
    if (entries.length === 0) return { current: 0, longest: 0 };
    
    const dates = [...new Set(entries.map(e => e.date).filter(Boolean))].sort();
    if (dates.length === 0) return { current: 0, longest: 0 };
    
    let longest = 1;
    let tempStreak = 1;
    
    for (let i = 1; i < dates.length; i++) {
      const d1 = new Date(dates[i-1]);
      const d2 = new Date(dates[i]);
      const diffTime = Math.abs(d2 - d1);
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      if (diffDays === 1) {
        tempStreak++;
        if (tempStreak > longest) longest = tempStreak;
      } else if (diffDays > 1) {
        tempStreak = 1;
      }
    }
    
    // Current streak validation relative to today's local date
    const localTodayStr = getTodayDateString(); // 'YYYY-MM-DD'
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const localYesterdayStr = formatDateISO(yesterday);
    
    const hasToday = dates.includes(localTodayStr);
    const hasYesterday = dates.includes(localYesterdayStr);
    
    let current = 0;
    if (hasToday || hasYesterday) {
      let checkDate = hasToday ? new Date(localTodayStr) : new Date(localYesterdayStr);
      current = 1;
      
      while (true) {
        checkDate.setDate(checkDate.getDate() - 1);
        const checkStr = checkDate.toLocaleDateString('en-CA');
        if (dates.includes(checkStr)) {
          current++;
        } else {
          break;
        }
      }
    }
    
    if (current > longest) longest = current;
    
    return { current, longest };
  })());
  
  // Data Portability handlers
  function exportData() {
    if (entries.length === 0) {
      showToast("No journal entries available to export.", "warning");
      return;
    }
    
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(entries, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `journal_backup_${getTodayDateString()}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast("Journal backup exported successfully!", "success");
  }
  
  function triggerFileInput() {
    if (fileInput) fileInput.click();
  }
  
  function handleImport(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const imported = JSON.parse(e.target.result);
        if (!Array.isArray(imported)) {
          throw new Error("Invalid file content. Must be a JSON array of journal entries.");
        }
        
        let count = 0;
        for (const entry of imported) {
          if (entry.id && entry.title && entry.content) {
            await saveEntry({
              id: entry.id,
              title: entry.title,
              content: entry.content,
              date: entry.date || getTodayDateString(),
              timestamp: entry.timestamp || Date.now(),
              mood: entry.mood || 'calm',
              tags: Array.isArray(entry.tags) ? entry.tags : []
            });
            count++;
          }
        }
        
        if (count === 0) {
          showToast("No valid journal entries found in file.", "warning");
        } else {
          showToast(`Successfully imported ${count} entries!`, "success");
          if (ondataImported) ondataImported();
        }
      } catch (err) {
        console.error(err);
        showToast("Failed to parse file. Ensure it is a valid backup JSON.", "error");
      }
    };
    reader.readAsText(file);
    if (fileInput) fileInput.value = ''; // Reset input selection
  }
</script>

<div class="stats-container">
  <div class="metrics-grid">
    <div class="metric-card glass-panel glow-hover">
      <div class="card-icon">📝</div>
      <div class="metric-value">{totalEntries}</div>
      <div class="metric-label">Total Entries</div>
    </div>
    
    <div class="metric-card glass-panel glow-hover">
      <div class="card-icon">🔥</div>
      <div class="metric-value">{streaks.current}</div>
      <div class="metric-label">Current Streak</div>
    </div>
    
    <div class="metric-card glass-panel glow-hover">
      <div class="card-icon">🏆</div>
      <div class="metric-value">{streaks.longest}</div>
      <div class="metric-label">Longest Streak</div>
    </div>
    
    <div class="metric-card glass-panel glow-hover">
      <div class="card-icon">✍️</div>
      <div class="metric-value">{avgWords}</div>
      <div class="metric-label">Avg Words / Entry</div>
    </div>
  </div>

  <div class="charts-row">
    <!-- Mood Distribution Chart -->
    <div class="chart-card glass-panel">
      <h3 class="chart-title">Mood Breakdown</h3>
      {#if totalEntries === 0}
        <div class="empty-chart">Write entries with moods to see breakdown</div>
      {:else}
        <div class="donut-chart-container">
          <svg width="150" height="150" viewBox="0 0 100 100" class="donut-svg">
            {#each donutSlices as slice}
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="transparent"
                stroke={slice.color}
                stroke-width="12"
                stroke-dasharray={slice.dasharray}
                stroke-dashoffset={slice.dashoffset}
                transform="rotate(-90 50 50)"
                class="donut-segment"
              />
            {/each}
            <circle cx="50" cy="50" r="30" fill="#161824" />
            <text x="50" y="53" text-anchor="middle" fill="var(--text-primary)" font-size="12" font-weight="600">
              {totalEntries} Total
            </text>
          </svg>
          
          <div class="chart-legend">
            {#each moodPercentages as item}
              <div class="legend-item">
                <span class="legend-bullet" style="background-color: {item.color}"></span>
                <span class="legend-label">{item.label}</span>
                <span class="legend-percent">{item.percentage}% ({item.count})</span>
              </div>
            {/each}
          </div>
        </div>
      {/if}
    </div>

    <!-- Data Portability Tools -->
    <div class="chart-card glass-panel portability-panel">
      <h3 class="chart-title">Portability & Backup</h3>
      <p class="panel-desc">All your thoughts remain purely offline. Download a local copy of your backup or restore past memories easily.</p>
      
      <div class="portability-buttons">
        <button class="btn-primary flex-btn" onclick={exportData}>
          <span>📥</span> Export Backup JSON
        </button>
        
        <button class="btn-secondary flex-btn" onclick={triggerFileInput}>
          <span>📤</span> Import Backup JSON
        </button>
        <input 
          type="file" 
          accept=".json" 
          bind:this={fileInput} 
          onchange={handleImport} 
          style="display: none;" 
        />
      </div>
    </div>
  </div>
</div>

<style>
  .stats-container {
    display: flex;
    flex-direction: column;
    gap: 24px;
    padding: 4px;
  }

  .metrics-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 16px;
  }

  .metric-card {
    background: var(--bg-surface);
    padding: 20px;
    border-radius: var(--radius-md);
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    transition: all var(--transition-normal);
  }

  .card-icon {
    font-size: 2rem;
  }

  .metric-value {
    font-size: 2.2rem;
    font-weight: 700;
    color: var(--text-primary);
    background: var(--accent-gradient);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }

  .metric-label {
    font-size: 0.85rem;
    color: var(--text-secondary);
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }

  .charts-row {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
    gap: 24px;
  }

  .chart-card {
    background: var(--bg-surface);
    padding: 24px;
    border-radius: var(--radius-md);
    min-height: 240px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .chart-title {
    font-size: 1.15rem;
    font-weight: 600;
    color: var(--text-primary);
  }

  .empty-chart {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    color: var(--text-muted);
    font-size: 0.95rem;
    text-align: center;
    border: 1px dashed var(--border-color);
    border-radius: var(--radius-sm);
    padding: 20px;
  }

  .donut-chart-container {
    display: flex;
    align-items: center;
    justify-content: space-around;
    gap: 16px;
    flex-wrap: wrap;
    flex: 1;
  }

  .donut-svg {
    transform: rotate(0deg);
  }

  .donut-segment {
    transition: stroke-dashoffset var(--transition-slow);
  }

  .chart-legend {
    display: flex;
    flex-direction: column;
    gap: 8px;
    max-width: 200px;
    width: 100%;
  }

  .legend-item {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.85rem;
  }

  .legend-bullet {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .legend-label {
    color: var(--text-secondary);
    flex: 1;
  }

  .legend-percent {
    font-weight: 500;
    color: var(--text-primary);
  }

  .portability-panel {
    justify-content: space-between;
  }

  .panel-desc {
    font-size: 0.95rem;
    line-height: 1.6;
    color: var(--text-secondary);
  }

  .portability-buttons {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .flex-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    font-size: 0.95rem;
    padding: 12px;
    border-radius: var(--radius-sm);
  }
</style>
