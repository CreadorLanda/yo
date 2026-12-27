import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

/** Which phone this is, for whoever made what is being tested on it: what kind it is, and nothing that tells one from another. */
export function phoneParts(): { model: string; os: string; app: string } {
  const os = Platform.select({ ios: 'iOS', android: 'Android', default: 'Web' });
  const version = Device.osVersion ?? (Platform.OS === 'web' ? '' : String(Platform.Version));
  return { model: (Device.modelName ?? os).slice(0, 60), os: `${os} ${version}`.trim().slice(0, 40), app: Constants.expoConfig?.version ?? '0.0.0' };
}

export const thisPhone = (): string => {
  const { model, os } = phoneParts();
  return model === os ? os : `${model} · ${os}`;
};
