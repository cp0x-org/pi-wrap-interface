import type { ReactNode } from 'react';
import { RainbowKitProvider, type Locale } from '@rainbow-me/rainbowkit';
import { piRainbowTheme } from '@cp0x/pi-ui/rainbowkit';
import useConfig from 'hooks/useConfig';
import type { I18n } from 'types/config';

interface RainbowKitThemeProviderProps {
  children: ReactNode;
}

// Maps the app locale onto RainbowKit's own locale so the wallet modal, account
// button and network switcher follow the language picked in the header.
const rainbowKitLocale: Record<I18n, Locale> = {
  en: 'en-US',
  zh: 'zh-CN'
};

const RainbowKitThemeProvider = ({ children }: RainbowKitThemeProviderProps) => {
  const { i18n } = useConfig();

  return (
    <RainbowKitProvider theme={piRainbowTheme} modalSize="compact" locale={rainbowKitLocale[i18n] ?? 'en-US'}>
      {children}
    </RainbowKitProvider>
  );
};

export default RainbowKitThemeProvider;
