/** Deleting customers and providers is only on where explicitly enabled (local, watchtower-dev).
 *  Production needs it too before the apps are on Google Play: the website promises deletion on request.
 *  Server-only: pages pass the result down, and the delete actions check it again. */
export function isAccountDeletionEnabled(): boolean {
  return process.env.ALLOW_ACCOUNT_DELETION === 'true';
}

export const ACCOUNT_DELETION_DISABLED = 'Deleting accounts is disabled in this environment.';
