const key = 'myoquest-sessions-v1';
export const readText = async () => localStorage.getItem(key) ?? '[]';
export const writeText = async text => localStorage.setItem(key, text);
