const key = 'myoquest-sessions-v1';
export const readText = async custom => localStorage.getItem(custom || key) ?? (custom ? null : '[]');
export const writeText = async (text,custom) => localStorage.setItem(custom || key,text);
