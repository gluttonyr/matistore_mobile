import AsyncStorage from '@react-native-async-storage/async-storage';

const CHRISTMAS_DIALOG_KEY = 'christmas_dialog_seen:';

export async function isChristmasDialogSeen(userId: string): Promise<boolean> {
  return (await AsyncStorage.getItem(`${CHRISTMAS_DIALOG_KEY}${userId}`)) !== null;
}

export async function markChristmasDialogSeen(userId: string): Promise<void> {
  await AsyncStorage.setItem(`${CHRISTMAS_DIALOG_KEY}${userId}`, new Date().toISOString());
}
