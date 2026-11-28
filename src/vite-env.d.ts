/// <reference types="vite/client" />

interface ImportMetaEnv {
  // 'true' → фронтендът ползва MockSim, 'false' → истинската симулация.
  readonly VITE_USE_MOCK_SIM: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
