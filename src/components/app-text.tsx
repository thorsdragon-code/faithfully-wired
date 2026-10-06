import { Text, type TextProps } from 'react-native';

import { colors, typography } from '@/theme/tokens';

type AppTextProps = TextProps & {
  variant?: keyof typeof typography;
  tone?: 'primary' | 'secondary' | 'accent';
};

const textColors = { primary: colors.text, secondary: colors.textSecondary, accent: colors.accent };

export function AppText({ variant = 'body', tone = 'primary', style, ...props }: AppTextProps) {
  return (
    <Text
      {...props}
      allowFontScaling
      style={[typography[variant], { color: textColors[tone] }, style]}
    />
  );
}
