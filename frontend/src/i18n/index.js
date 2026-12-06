import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import en from './locales/en.json';
import rw from './locales/rw.json';
import fr from './locales/fr.json';
import pub from './public';
export const LANGUAGES = [
  { code: 'rw', label: 'Kinyarwanda', short: 'RW', flag: '🇷🇼' },
  { code: 'en', label: 'English', short: 'EN', flag: '🇬🇧' },
  { code: 'fr', label: 'Français', short: 'FR', flag: '🇫🇷' },
];
i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources: {
      en: { translation: { ...en, ...pub.en } },
      rw: { translation: { ...rw, ...pub.rw } },
      fr: { translation: { ...fr, ...pub.fr } },
    },
    fallbackLng: 'en',
    supportedLngs: ['rw', 'en', 'fr'],
    detection: { order: ['localStorage'], lookupLocalStorage: 'psf_lang', caches: ['localStorage'] },
    interpolation: { escapeValue: false },
    returnObjects: true,
  });
i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng;
});
export const hasChosenLanguage = () => {
  try {
    return !!localStorage.getItem('psf_lang');
  } catch {
    return true;
  }
};
export default i18n;
