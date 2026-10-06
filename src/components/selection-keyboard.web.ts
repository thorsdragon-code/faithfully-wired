import type { KeyboardEvent } from 'react';

// React Native Web handles Enter, but radio/tab roles also need Space and arrows.
// Keep DOM behavior isolated from the native controls.
export function selectionKeyboardProps(isTabStop: boolean) {
  return {
    tabIndex: isTabStop ? 0 : -1,
    onKeyDown(event: KeyboardEvent<HTMLElement>) {
      const { key, currentTarget } = event;
      if (key === ' ') {
        event.preventDefault();
        currentTarget.click();
        return;
      }

      const group = currentTarget.closest('[role="radiogroup"], [role="tablist"]');
      const items = Array.from(group?.querySelectorAll<HTMLElement>('[role="radio"], [role="tab"]') ?? []);
      const current = items.indexOf(currentTarget);
      if (current < 0) return;

      let next: number;
      if (key === 'ArrowRight' || key === 'ArrowDown') next = (current + 1) % items.length;
      else if (key === 'ArrowLeft' || key === 'ArrowUp') next = (current - 1 + items.length) % items.length;
      else if (key === 'Home') next = 0;
      else if (key === 'End') next = items.length - 1;
      else return;

      event.preventDefault();
      items[next].focus();
      items[next].click();
    },
  };
}
