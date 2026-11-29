import AsyncStorage from '@react-native-async-storage/async-storage';
const key = 'myoquest-snack:sessions:v1';
export async function readText(custom) { return (await AsyncStorage.getItem(custom || key)) ?? (custom ? null : '[]'); }
export async function writeText(text,custom) { await AsyncStorage.setItem(custom || key, text); }
