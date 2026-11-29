import { File, Paths } from 'expo-file-system';
const prefix = 'myoquest-sessions-v1';
const location = (suffix,key) => new File(Paths.document, (key || prefix) + suffix);
async function readable(file,key) {
  if (!file.exists) return null;
  const text = await file.text();
  try {
    const value=JSON.parse(text);
    return (key ? Number.isInteger(value) : Array.isArray(value)) ? text : null;
  } catch {
    return null;
  }
}
export async function readText(key) {
  const main = location('.json',key),
    backup = location('.previous.json',key);
  const text = (await readable(main,key)) ?? (await readable(backup,key));
  if (text !== null) return text;
  if (main.exists || backup.exists) throw Error('Unreadable history');
  return key ? null : '[]';
}
export async function writeText(text,key) {
  const temp = location('.next.json',key),
    main = location('.json',key),
    backup = location('.previous.json',key);
  if (temp.exists) temp.delete();
  temp.create();
  temp.write(text);
  if ((await readable(temp,key)) !== text) throw Error('Incomplete history write');
  if (main.exists) {
    if ((await readable(main,key)) !== null) {
      if (backup.exists) backup.delete();
      main.move(location('.previous.json',key));
    } else {
      main.delete();
    }
  }
  temp.move(location('.json',key));
}
