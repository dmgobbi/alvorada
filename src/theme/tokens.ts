/** Design tokens. "Rubric & Vellum": manuscript paper, iron-gall ink, rubric red. */
export type Palette = {
  bg: string; surface: string; sunk: string; ink: string; inkSoft: string; inkFaint: string; line: string;
  rubric: string; onRubric: string; rubricSoft: string; gold: string; goldText: string; goldSoft: string; lapis: string; moss: string;
  scrim: string; night: string; onNight: string;
};

export const light: Palette = {
  bg: '#F6EEDF', surface: '#FBF6EC', sunk: '#EDE2CE', ink: '#2A1F17', inkSoft: '#66554A', inkFaint: '#73645A',
  line: '#DCCDB2', rubric: '#B3361F', onRubric: '#FBF3E6', rubricSoft: '#F0D6CA', gold: '#9A6F17', goldText: '#82600F', goldSoft: '#EBD9A8',
  lapis: '#2F4A7A', moss: '#4D6B3A', scrim: 'rgba(42,31,23,0.45)', night: '#1B1612', onNight: '#F1E6D2',
};

export const dark: Palette = {
  bg: '#16110D', surface: '#201912', sunk: '#100C09', ink: '#F1E6D2', inkSoft: '#B9AA93', inkFaint: '#8E806D',
  line: '#3A2F25', rubric: '#E5674F', onRubric: '#1C0E09', rubricSoft: '#43231B', gold: '#DDAE50', goldText: '#DDAE50', goldSoft: '#4A3A17',
  lapis: '#8FA9DB', moss: '#9DBE82', scrim: 'rgba(0,0,0,0.6)', night: '#0E0B08', onNight: '#F1E6D2',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, huge: 48 } as const;
export const radius = { sm: 10, md: 16, lg: 24, pill: 999 } as const;

export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayItalic: 'Fraunces_400Regular_Italic',
  displayRegular: 'Fraunces_400Regular',
  read: 'Literata_400Regular',
  readItalic: 'Literata_400Regular_Italic',
  readBold: 'Literata_600SemiBold',
  ui: 'InstrumentSans_400Regular',
  uiMedium: 'InstrumentSans_500Medium',
  uiBold: 'InstrumentSans_600SemiBold',
} as const;

/** Type scale. Sizes are multiplied by the OS font scale by React Native itself. */
export const type = {
  hero: { fontFamily: fonts.display, fontSize: 40, lineHeight: 44, letterSpacing: -0.8 },
  title: { fontFamily: fonts.display, fontSize: 30, lineHeight: 35, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.display, fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  lead: { fontFamily: fonts.displayItalic, fontSize: 19, lineHeight: 27 },
  body: { fontFamily: fonts.ui, fontSize: 16, lineHeight: 23 },
  bodyStrong: { fontFamily: fonts.uiMedium, fontSize: 16, lineHeight: 23 },
  label: { fontFamily: fonts.uiBold, fontSize: 14, lineHeight: 18, letterSpacing: 0.1 },
  small: { fontFamily: fonts.ui, fontSize: 13, lineHeight: 18 },
  numeral: { fontFamily: fonts.display, fontSize: 64, lineHeight: 68, letterSpacing: -1.5 },
} as const;

/**
 * The one soft shadow (primary button). Ink-tinted at 0.12 on vellum; none in dark mode, where raised surfaces are
 * lighter in tone instead and a coloured glow reads cheap.
 */
export const shadow = (isDark: boolean, c: Palette) =>
  isDark ? {} : { shadowColor: c.ink, shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 3 };
