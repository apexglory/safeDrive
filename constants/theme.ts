/**
 * SafeDrive App Theme - Dark mode focused driving monitoring theme
 */

import { Platform } from 'react-native';

// Primary gradient colors
export const Gradients = {
  background: ['#0f2027', '#203a43', '#2c5364'],
  primary: ['#4facfe', '#00f2fe'],
  danger: ['#ff6b6b', '#ff8e8e'],
  warning: ['#ffd43b', '#ffe066'],
  success: ['#51cf66', '#69db7c'],
};

// Status colors
export const StatusColors = {
  good: '#51cf66',
  warning: '#ffd43b',
  alert: '#ff6b6b',
  info: '#4facfe',
  accent: '#00f2fe',
};

// Glass morphism styles
export const GlassStyle = {
  background: 'rgba(255, 255, 255, 0.08)',
  border: 'rgba(255, 255, 255, 0.1)',
  cardBackground: 'rgba(0, 0, 0, 0.3)',
};

const tintColorLight = '#4facfe';
const tintColorDark = '#4facfe';

export const Colors = {
  light: {
    text: '#11181C',
    textSecondary: '#687076',
    background: '#fff',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
    cardBackground: '#f5f5f5',
    border: '#e0e0e0',
  },
  dark: {
    text: '#ECEDEE',
    textSecondary: '#aaaaaa',
    background: '#0f2027',
    backgroundGradientStart: '#0f2027',
    backgroundGradientMiddle: '#203a43',
    backgroundGradientEnd: '#2c5364',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
    cardBackground: 'rgba(0, 0, 0, 0.3)',
    glassBackground: 'rgba(255, 255, 255, 0.08)',
    border: 'rgba(255, 255, 255, 0.1)',
    primary: '#4facfe',
    accent: '#00f2fe',
    success: '#51cf66',
    warning: '#ffd43b',
    danger: '#ff6b6b',
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
