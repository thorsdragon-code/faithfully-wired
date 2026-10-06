import type { TextStyle, ViewStyle } from 'react-native';

// A single, intentionally light palette. Capacity choices share every token.
export const colors = {
  background: '#F7F4EE',
  surface: '#FFFCF7',
  text: '#302F2A',
  textSecondary: '#64645B',
  accent: '#405B50',
  onAccent: '#FFFCF7',
  selected: '#E8EEE7',
  pressed: '#EDEAE2',
  border: '#D8D5CB',
  controlBorder: '#85867A',
  transparent: 'transparent',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;

// Native system fonts avoid downloads and honor each platform's familiar type.
export const typography = {
  title: { fontSize: 30, lineHeight: 38, fontWeight: '600' },
  brand: { fontSize: 20, lineHeight: 28, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 26, fontWeight: '400' },
  label: { fontSize: 18, lineHeight: 26, fontWeight: '500' },
  supporting: { fontSize: 15, lineHeight: 23, fontWeight: '400' },
  navigation: { fontSize: 14, lineHeight: 20, fontWeight: '500' },
  navigationSelected: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
} as const satisfies Record<string, TextStyle>;

export const radii = { control: 16, small: 8, round: 999 } as const;
export const borders = { thin: 1, strong: 2 } as const;

// Flat surfaces are the default; elevation must have a functional reason.
export const shadows = {
  none: { boxShadow: 'none', elevation: 0 },
} as const satisfies Record<string, ViewStyle>;

export const touchTargets = { minimum: 48, capacity: 92 } as const;
export const layout = {
  contentMaxWidth: 600,
  navigationMaxWidth: 680,
  navigationItemMinWidth: 60,
  radioSize: 24,
  radioDotSize: 10,
} as const;
