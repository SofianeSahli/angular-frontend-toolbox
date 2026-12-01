const keyOf = (bookId: string, month: string): string => `reminders:${bookId}:${month}`;

export function readConfirmed(bookId: string, month: string): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(keyOf(bookId, month)) ?? '[]');
    return Array.isArray(stored) && stored.every((id) => typeof id === 'string') ? stored : [];
  } catch {
    return [];
  }
}

export function writeConfirmed(bookId: string, month: string, ids: readonly string[]): void {
  try {
    localStorage.setItem(keyOf(bookId, month), JSON.stringify(ids));
  } catch {
    return;
  }
}
