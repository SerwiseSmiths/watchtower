/** Deleting customers and providers is only on where explicitly enabled (local + watchtower-dev).
 *  Server-only: pages pass the result down, and the delete actions check it again. */
export function isAccountDeletionEnabled(): boolean {
  return process.env.ALLOW_ACCOUNT_DELETION === 'true';
}

export const ACCOUNT_DELETION_DISABLED = 'Deleting accounts is disabled in this environment.';
