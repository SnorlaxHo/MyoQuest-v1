import { File, Paths } from 'expo-file-system';
const prefix = 'myoquest-sessions-v1';
const location = suffix => new File(Paths.document, prefix + suffix);
async function readable(file) {
  if (!file.exists) return null;
  const text = await file.text();
  try {
    return Array.isArray(JSON.parse(text)) ? text : null;
  } catch {
    return null;
  }
}
export async function readText() {
  const main = location('.json'),
    backup = location('.previous.json');
  const text = (await readable(main)) ?? (await readable(backup));
  if (text !== null) return text;
  if (main.exists || backup.exists) throw Error('Unreadable history');
  return '[]';
}
export async function writeText(text) {
  const temp = location('.next.json'),
    main = location('.json'),
    backup = location('.previous.json');
  if (temp.exists) temp.delete();
  temp.create();
  temp.write(text);
  if ((await readable(temp)) !== text) throw Error('Incomplete history write');
  if (main.exists) {
    if ((await readable(main)) !== null) {
      if (backup.exists) backup.delete();
      main.move(location('.previous.json'));
    } else {
      main.delete();
    }
  }
  temp.move(location('.json'));
}
