<script>
  let { entries = [], selectedDateStr = '', onselectDate } = $props();
  
  let currentDate = $state(new Date());
  let currentYear = $derived(currentDate.getFullYear());
  let currentMonth = $derived(currentDate.getMonth()); // 0-indexed
  
  // Date map: 'YYYY-MM-DD' -> entry
  let entryDatesMap = $derived(entries.reduce((acc, entry) => {
    if (entry.date) {
      acc[entry.date] = entry;
    }
    return acc;
  }, {}));
  
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  
  const daysOfWeek = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  
  function getDaysInMonth(year, month) {
    return new Date(year, month + 1, 0).getDate();
  }
  
  function getFirstDayOfMonth(year, month) {
    return new Date(year, month, 1).getDay(); // 0 = Sun, 6 = Sat
  }
  
  let daysInMonth = $derived(getDaysInMonth(currentYear, currentMonth));
  let firstDayIdx = $derived(getFirstDayOfMonth(currentYear, currentMonth));
  
  // Generate calendar grid
  let calendarCells = $derived((() => {
    const cells = [];
    
    // Previous month padding
    const prevMonthVal = currentMonth === 0 ? 11 : currentMonth - 1;
    const prevYearVal = currentMonth === 0 ? currentYear - 1 : currentYear;
    const prevMonthDays = getDaysInMonth(prevYearVal, prevMonthVal);
    
    for (let i = firstDayIdx - 1; i >= 0; i--) {
      cells.push({
        day: prevMonthDays - i,
        isCurrentMonth: false,
        dateStr: ''
      });
    }
    
    // Current month days
    for (let day = 1; day <= daysInMonth; day++) {
      const monthStr = String(currentMonth + 1).padStart(2, '0');
      const dayStr = String(day).padStart(2, '0');
      const dateStr = `${currentYear}-${monthStr}-${dayStr}`;
      
      cells.push({
        day,
        isCurrentMonth: true,
        dateStr,
        hasEntry: !!entryDatesMap[dateStr],
        entry: entryDatesMap[dateStr]
      });
    }
    
    // Next month padding to fill standard grid
    const totalCells = Math.ceil(cells.length / 7) * 7;
    const nextMonthPadding = totalCells - cells.length;
    for (let i = 1; i <= nextMonthPadding; i++) {
      cells.push({
        day: i,
        isCurrentMonth: false,
        dateStr: ''
      });
    }
    
    return cells;
  })());
  
  function prevMonth() {
    currentDate = new Date(currentYear, currentMonth - 1, 1);
  }
  
  function nextMonth() {
    currentDate = new Date(currentYear, currentMonth + 1, 1);
  }
  
  function handleDayClick(cell) {
    if (!cell.isCurrentMonth) return;
    if (onselectDate) {
      onselectDate({
        dateStr: cell.dateStr,
        entry: cell.entry
      });
    }
  }
</script>

<div class="calendar-wrapper glass-panel">
  <div class="calendar-header">
    <button class="nav-btn" onclick={prevMonth} aria-label="Previous Month">&lsaquo;</button>
    <span class="month-title">{monthNames[currentMonth]} {currentYear}</span>
    <button class="nav-btn" onclick={nextMonth} aria-label="Next Month">&rsaquo;</button>
  </div>
  
  <div class="calendar-grid">
    {#each daysOfWeek as day}
      <div class="day-label">{day}</div>
    {/each}
    
    {#each calendarCells as cell}
      <!-- svelte-ignore a11y-click-events-have-key-events -->
      <!-- svelte-ignore a11y-no-static-element-interactions -->
      <div 
        class="calendar-day" 
        class:other-month={!cell.isCurrentMonth}
        class:has-entry={cell.hasEntry}
        class:selected={cell.dateStr === selectedDateStr}
        onclick={() => handleDayClick(cell)}
        style={cell.hasEntry && cell.entry.mood ? `border-bottom: 3px solid var(--mood-${cell.entry.mood})` : ''}
      >
        <span class="day-num">{cell.day}</span>
        {#if cell.hasEntry}
          <div class="indicator" style="background-color: var(--mood-{cell.entry.mood || 'happy'})"></div>
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .calendar-wrapper {
    padding: 16px;
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .calendar-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 4px;
  }

  .month-title {
    font-size: 1.05rem;
    font-weight: 600;
    color: var(--text-primary);
  }

  .nav-btn {
    background: rgba(255, 255, 255, 0.04);
    border: 1px solid var(--border-color);
    color: var(--text-secondary);
    border-radius: 50%;
    width: 28px;
    height: 28px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 1.25rem;
    line-height: 1;
  }

  .nav-btn:hover {
    background: rgba(255, 255, 255, 0.1);
    color: var(--text-primary);
    border-color: var(--border-hover);
  }

  .calendar-grid {
    display: grid;
    grid-template-columns: repeat(7, 1fr);
    gap: 6px;
    text-align: center;
  }

  .day-label {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--text-muted);
    text-transform: uppercase;
    padding-bottom: 6px;
  }

  .calendar-day {
    position: relative;
    aspect-ratio: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 8px;
    font-size: 0.85rem;
    font-weight: 400;
    color: var(--text-primary);
    cursor: pointer;
    background: rgba(255, 255, 255, 0.01);
    border: 1px solid transparent;
    transition: all var(--transition-fast);
  }

  .calendar-day:hover {
    background: rgba(255, 255, 255, 0.06);
    border-color: var(--border-hover);
  }

  .other-month {
    color: var(--text-muted);
    opacity: 0.35;
    cursor: default;
    pointer-events: none;
  }

  .has-entry {
    background: rgba(255, 255, 255, 0.03);
    font-weight: 500;
  }

  .selected {
    background: var(--bg-surface-opaque) !important;
    border-color: var(--border-active) !important;
    box-shadow: 0 0 10px var(--accent-glow);
    font-weight: 600;
  }

  .indicator {
    position: absolute;
    bottom: 4px;
    width: 4px;
    height: 4px;
    border-radius: 50%;
    box-shadow: 0 0 6px currentColor;
  }
</style>
