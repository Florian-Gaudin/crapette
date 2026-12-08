/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Serveur PeerJS personnel (facultatif) : par défaut, le serveur public gratuit de PeerJS. */
  readonly VITE_PEER_HOST?: string;
  readonly VITE_PEER_PORT?: string;
  readonly VITE_PEER_PATH?: string;
  readonly VITE_PEER_SECURE?: string;
  readonly VITE_PEER_KEY?: string;
  /** Serveurs ICE (JSON, ex. '[{"urls":"stun:stun.example.org:3478"}]'). Par défaut : STUN publics. */
  readonly VITE_ICE_SERVERS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
