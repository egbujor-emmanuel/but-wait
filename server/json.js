/**
 * The object in a model's answer. The error never quotes the answer, because the viewer's own words may be in it and errors are logged.
 * @param {string} raw
 * @returns {any}
 */
export function objectIn(raw) {
  try {
    return JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
  } catch {
    throw new Error('the answer was not JSON');
  }
}
