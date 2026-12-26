import { CANALI } from './canale';

/** Che cosa è stato compilato e per quale canale (vedi vite.config.mts). */
export type BuildInfo = typeof __APP_BUILD__;

export const APP_BUILD: BuildInfo = __APP_BUILD__;
export const IS_BETA = APP_BUILD.channel === 'beta';
export const CANALE = CANALI[APP_BUILD.channel];
export const LOGO_URL = `${import.meta.env.BASE_URL}${CANALE.icone}icon.svg`;

/** Chiave di localStorage o sessionStorage del canale. */
export const chiave = (nome: string) => CANALE.prefisso + nome;
