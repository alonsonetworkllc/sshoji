import { apple } from '@/core/platform';
import { en } from './en';

export const hi: typeof en = {
    title: 'सेटिंग्स',
    hint: 'भाषा, लाइट या डार्क मोड और वह टर्मिनल चुनें जो “कनेक्ट करें” से खुलता है',
    welcome: 'sshoji में आपका स्वागत है',
    welcomeHelp: 'अपनी भाषा, दिखावट और टर्मिनल चुनें। आप इन्हें बाद में सेटिंग्स में बदल सकते हैं।',
    language: 'भाषा',
    theme: 'दिखावट',
    themes: { system: 'सिस्टम', light: 'लाइट', dark: 'डार्क' },
    terminal: 'टर्मिनल',
    terminalHelp: '“कनेक्ट करें” आपके होस्ट इस ऐप में खोलता है।',
    noTerminals: `ऐसा कोई टर्मिनल नहीं मिला जो sshoji के साथ काम करे। ${apple ? 'Warp या iTerm' : 'GNOME Terminal या Konsole'} इंस्टॉल करें, फिर सेटिंग्स दोबारा खोलें।`,
    failed: 'आपकी सेटिंग्स पढ़ी या सेव नहीं की जा सकीं। फिर से कोशिश करें।',
    terminals: { ...en.terminals, system: 'सिस्टम डिफ़ॉल्ट' },
};
