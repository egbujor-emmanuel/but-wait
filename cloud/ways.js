// Where the AI services live, for a machine without Fly's gateway. The keys are in the host's settings, never in the code.
const DOORS = {
  gemini: ['https://generativelanguage.googleapis.com', 'GEMINI_API_KEY', key => ({ 'x-goog-api-key': key })],
  groq: ['https://api.groq.com', 'GROQ_API_KEY', key => ({ authorization: `Bearer ${key}` })],
  deepgram: ['https://api.deepgram.com', 'DEEPGRAM_API_KEY', key => ({ authorization: `Token ${key}` })],
};
// Box takes uploads at another address. Fly's gateway has that under /upload.
const boxUrl = path => (path.startsWith('/upload/') ? 'https://upload.box.com/api/2.0/files/content' : `https://api.box.com${path}`);

/** @param {{token: () => Promise<string|null>, linked: () => Promise<boolean>}} box @param {object} env */
export const ways =
  (box, env = process.env) =>
  async (provider, path) => {
    if (provider === 'box') {
      if (!(await box.linked())) return null;
      return { url: boxUrl(path), headers: path ? { authorization: `Bearer ${await box.token()}` } : {} };
    }
    const [base, name, headers] = DOORS[provider] || [],
      key = env[name]?.trim();
    return key ? { url: base + path, headers: headers(key) } : null;
  };
