const KEYS = {
  apiKey: 'aip:apiKey',
  model: 'aip:model',
  jd: 'aip:jd',
  cv: 'aip:cv',
  cvName: 'aip:cvName',
  run: 'aip:run',
  history: 'aip:history',
}

function read(key, fallback = null) {
  try {
    const raw = localStorage.getItem(key)
    if (raw == null) return fallback
    return JSON.parse(raw)
  } catch {
    return fallback
  }
}

function write(key, value) {
  if (value == null) localStorage.removeItem(key)
  else localStorage.setItem(key, JSON.stringify(value))
}

export const storage = {
  KEYS,
  getApiKey: () => read(KEYS.apiKey, ''),
  setApiKey: (v) => write(KEYS.apiKey, v),
  getModel: () => read(KEYS.model, 'claude-opus-4-7'),
  setModel: (v) => write(KEYS.model, v),
  getJD: () => read(KEYS.jd, ''),
  setJD: (v) => write(KEYS.jd, v),
  getCV: () => read(KEYS.cv, ''),
  setCV: (v) => write(KEYS.cv, v),
  getCVName: () => read(KEYS.cvName, ''),
  setCVName: (v) => write(KEYS.cvName, v),
  getRun: () => read(KEYS.run, null),
  setRun: (v) => write(KEYS.run, v),
  clearRun: () => write(KEYS.run, null),
  getHistory: () => read(KEYS.history, []),
  setHistory: (v) => write(KEYS.history, v),
  pushHistory: (entry) => {
    const list = read(KEYS.history, [])
    list.unshift(entry)
    write(KEYS.history, list.slice(0, 50))
  },
  resetAll: () => {
    Object.values(KEYS).forEach((k) => localStorage.removeItem(k))
  },
}
