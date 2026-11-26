/**
 * Logs simulated analytics message after successful primary actions.
 */
export function logAnalytics(actionDetails = '') {
  console.log('[Analytics] User interacted with End-to-End Frequent Flyer Portal');
  if (actionDetails && typeof console.debug === 'function') {
    console.debug('[Analytics Detail]', actionDetails);
  }
}
