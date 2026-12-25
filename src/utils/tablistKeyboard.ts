import type { KeyboardEvent } from 'react';

export function handleTabListKeyDown<T extends string>(
  event: KeyboardEvent<HTMLElement>,
  tabs: readonly T[],
  currentTab: T,
  onSelect: (nextTab: T) => void
): void {
  const currentIndex = tabs.indexOf(currentTab);
  if (currentIndex === -1) return;

  let nextIndex = -1;
  if (event.key === 'ArrowRight') {
    nextIndex = (currentIndex + 1) % tabs.length;
  } else if (event.key === 'ArrowLeft') {
    nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
  } else if (event.key === 'Home') {
    nextIndex = 0;
  } else if (event.key === 'End') {
    nextIndex = tabs.length - 1;
  } else {
    return;
  }

  event.preventDefault();
  const nextTab = tabs[nextIndex];
  onSelect(nextTab);

  const tablist = event.currentTarget.closest('[role="tablist"]');
  const tabButtons = tablist?.querySelectorAll<HTMLElement>('[role="tab"]');
  tabButtons?.[nextIndex]?.focus();
}
