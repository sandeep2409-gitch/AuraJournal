<script>
  import { toasts } from '../toastStore.js';
  import { fly, fade } from 'svelte/transition';
</script>

<div class="toast-container">
  {#each $toasts as toast (toast.id)}
    <div 
      class="toast toast-{toast.type}" 
      in:fly={{ y: 20, duration: 300 }} 
      out:fade={{ duration: 200 }}
    >
      <span class="icon">
        {#if toast.type === 'success'}
          ✓
        {:else if toast.type === 'error'}
          ✕
        {:else if toast.type === 'warning'}
          ⚠
        {:else}
          ℹ
        {/if}
      </span>
      <span class="message">{toast.message}</span>
    </div>
  {/each}
</div>

<style>
  .toast-container {
    position: fixed;
    bottom: 24px;
    right: 24px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    z-index: 9999;
    pointer-events: none;
  }

  .toast {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 18px;
    border-radius: var(--radius-sm);
    color: #fff;
    font-size: 0.9rem;
    font-weight: 500;
    box-shadow: 0 4px 15px rgba(0, 0, 0, 0.4);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.1);
  }

  .toast-success {
    background: rgba(46, 204, 113, 0.85);
    border-color: rgba(46, 204, 113, 0.4);
  }

  .toast-error {
    background: rgba(231, 76, 60, 0.85);
    border-color: rgba(231, 76, 60, 0.4);
  }

  .toast-warning {
    background: rgba(241, 196, 15, 0.85);
    border-color: rgba(241, 196, 15, 0.4);
    color: #1a1a1a;
  }
  .toast-warning .icon {
    color: #1a1a1a;
  }

  .toast-info {
    background: rgba(52, 152, 219, 0.85);
    border-color: rgba(52, 152, 219, 0.4);
  }

  .icon {
    font-weight: bold;
    font-size: 1.1rem;
  }

  .message {
    line-height: 1.4;
  }
</style>
