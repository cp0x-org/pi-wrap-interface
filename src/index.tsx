import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WagmiProvider } from 'wagmi';
import { Buffer } from 'buffer';

import App from 'App';
import RainbowKitThemeProvider from 'components/RainbowKitThemeProvider';
import { ConfigProvider } from 'contexts/ConfigContext';
import reportWebVitals from 'reportWebVitals';
import * as serviceWorker from 'serviceWorker';
import { config } from './wagmi-config';

import 'assets/scss/style.scss';
import '@rainbow-me/rainbowkit/styles.css';
import '@cp0x/pi-ui/style.css';
import './index.css';

globalThis.Buffer = Buffer;

const queryClient = new QueryClient();
const container = document.getElementById('root');
const root = createRoot(container!);

root.render(
  <ConfigProvider>
    <WagmiProvider reconnectOnMount={false} config={config}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitThemeProvider>
          <App />
        </RainbowKitThemeProvider>
      </QueryClientProvider>
    </WagmiProvider>
  </ConfigProvider>
);

serviceWorker.unregister();
reportWebVitals();
