// Use the vendored declarations for the pi-ui subpath imports.
declare module '@cp0x/pi-ui/mui' {
  export const createPiTheme: typeof import('../../vendor/pi-ui/dist/mui.js').createPiTheme;
}

declare module '@cp0x/pi-ui/rainbowkit' {
  export const piRainbowTheme: typeof import('../../vendor/pi-ui/dist/rainbowkit.js').piRainbowTheme;
}
