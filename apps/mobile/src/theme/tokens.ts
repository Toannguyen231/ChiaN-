export const colors = {
  // Approved Figma Design System tokens (node 2:133)
  forest: '#173E32',
  lime: '#D0F477',
  ink: '#20392F',
  muted: '#66766D',
  paper: '#F7F8F2',
  white: '#FFFFFF',
  line: '#E3E8DE',
  lavender: '#EAE5FC',
  purple: '#6E55A5',
  coral: '#AD4C38',
  peach: '#FCE8DD',

  // Dark-surface text tints observed directly in Figma Screens 01 & 04
  onForestMuted: '#DCE7D8',
  onForestLabel: '#CEDFCB',

  // Subtle pastel tint surfaces harmonious with Design System
  sage: '#E4F0E7',
  butter: '#FBF3D5',
  butterInk: '#7A5612',

  // Warm Modern Editorial Fintech v2 semantic tokens (aligned with Figma Redesign v2)
  surfaceSubtle: '#EFF2EB',
  forestElevated: '#1F4D3F',
  divider: '#ECF0E8',
  oweSurface: '#FDF1EC',
  positive: '#176B4A',
  positiveSurface: '#E5F5EC',
} as const;

export const fonts = {
  regular: 'BeVietnamPro_400Regular',
  medium: 'BeVietnamPro_500Medium',
  semiBold: 'BeVietnamPro_600SemiBold',
  bold: 'BeVietnamPro_700Bold',
  extraBold: 'BeVietnamPro_800ExtraBold',
} as const;

export const typography = {
  heroDisplay: {
    fontFamily: fonts.extraBold,
    fontSize: 39,
    lineHeight: Math.round(39 * 1.32),
  },
  heading: {
    fontFamily: fonts.bold,
    fontSize: 32,
    lineHeight: Math.round(32 * 1.4),
  },
  screenHeading: {
    fontFamily: fonts.bold,
    fontSize: 27,
    lineHeight: Math.round(27 * 1.45),
  },
  headerTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 19,
    lineHeight: Math.round(19 * 1.45),
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 20,
    lineHeight: Math.round(20 * 1.45),
  },
  body: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: Math.round(14 * 1.45),
  },
  bodyLarge: {
    fontFamily: fonts.regular,
    fontSize: 15,
    lineHeight: Math.round(15 * 1.45),
  },
  button: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    lineHeight: Math.round(15 * 1.45),
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: Math.round(12 * 1.45),
  },
  micro: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    lineHeight: Math.round(11 * 1.45),
  },
  caption: {
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: Math.round(11 * 1.45),
  },
  otpDigit: {
    fontFamily: fonts.semiBold,
    fontSize: 23,
    lineHeight: Math.round(23 * 1.35),
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
  screenPaddingX: 24,
} as const;

export const radii = {
  otpBox: 14,
  iconBadge: 14,
  input: 16,
  chip: 18,
  button: 18,
  row: 18,
  card: 20,
  featureCard: 22,
  heroCard: 24,
  pill: 999,
} as const;

export const sizes = {
  buttonHeight: 56,
  inputHeight: 60,
  minTouchTarget: 48,
  maxContentWidth: 460,
} as const;

export const shadows = {
  card: {
    shadowColor: '#173E32',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.045,
    shadowRadius: 14,
    elevation: 2,
  },
  elevated: {
    shadowColor: '#173E32',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 4,
  },
  hero: {
    shadowColor: '#173E32',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 6,
  },
} as const;

export const tabularNums = {
  fontVariant: ['tabular-nums'] as ['tabular-nums'],
};
