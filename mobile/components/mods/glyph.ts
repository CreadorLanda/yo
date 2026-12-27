import Ionicons from '@expo/vector-icons/Ionicons';

type Name = keyof typeof Ionicons.glyphMap;

/** The icon of a name that a mod wrote, or nothing when this app does not have it. */
export const glyph = (name: unknown): Name | null => (typeof name === 'string' && Object.hasOwn(Ionicons.glyphMap, name) ? (name as Name) : null);
