import AsyncStorage from '@react-native-async-storage/async-storage';
const key = 'myoquest-snack:sessions:v1';
export async function readText() { return (await AsyncStorage.getItem(key)) ?? '[]'; }
export async function writeText(text) { await AsyncStorage.setItem(key, text); }
