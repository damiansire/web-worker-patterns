/// <reference lib="webworker" />

/**
 * Gets the pile main copied for it (the last scene of the story) and says that it arrived. It
 * does nothing with it on purpose: whatever the page waited was main copying.
 *
 *   in:  the pile
 *   out: 'arrived'
 */
addEventListener('message', () => postMessage('arrived'));
