import { EXTENSION_ID } from '../constants'

// Sends the Supabase session to the Chrome extension after login/signup.
// Silent fail if extension isn't installed or ID doesn't match yet.
export function bridgeSessionToExtension(session) {
  if (typeof chrome === 'undefined' || !chrome.runtime?.sendMessage) return
  try {
    chrome.runtime.sendMessage(EXTENSION_ID, { type: 'SESSION_READY', session })
  } catch (e) {
    // Extension not installed or ID mismatch — silent fail
    console.log('Extension bridge silent fail:', e)
  }
}
