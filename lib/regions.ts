import type { LangCode } from "./i18n";
import type { RegionCode } from "./types";

export interface RegionContact {
  label: string;
  phone?: string;
  url?: string;
  urlLabel?: string;
}

export interface Region {
  code: RegionCode;
  name: string;
  contacts: RegionContact[];
  steps: string[];
  stepsByLang: Record<LangCode, string[]>;
}

export const REGIONS: Record<RegionCode, Region> = {
  // Last verified: 2026-11-30
  global: {
    code: "global",
    name: "Global",
    contacts: [{ label: "Find your bank's fraud number" }],
    steps: [
      "Open your bank's official app or look at the back of your card to find its fraud number.",
      "Call that number and tell the bank what happened. Ask them to stop any payment you made.",
      "Keep the message, the sender's details and any payment reference for your report.",
    ],
    stepsByLang: {
      en: [
        "Open your bank's official app or look at the back of your card to find its fraud number.",
        "Call that number and tell the bank what happened. Ask them to stop any payment you made.",
        "Keep the message, the sender's details and any payment reference for your report.",
      ],
      hi: [
        "अपने बैंक का आधिकारिक ऐप खोलें या कार्ड के पीछे उसका फ्रॉड हेल्पलाइन नंबर देखें।",
        "उस नंबर पर कॉल करें और बैंक को पूरी घटना बताएँ। किए गए किसी भी भुगतान को रोकने के लिए कहें।",
        "अपनी रिपोर्ट के लिए संदेश, प्रेषक का विवरण और किसी भी भुगतान संदर्भ संख्या को संभाल कर रखें।",
      ],
      es: [
        "Abre la app oficial de tu banco o mira el reverso de tu tarjeta para encontrar su número antifraude.",
        "Llama a ese número y explica al banco lo ocurrido. Pídeles que detengan cualquier pago realizado.",
        "Guarda el mensaje, los datos del remitente y cualquier referencia de pago para tu denuncia.",
      ],
      pt: [
        "Abra o aplicativo oficial do seu banco ou veja o verso do cartão para achar o número antifraude.",
        "Ligue para esse número e informe ao banco o que aconteceu. Peça para bloquear qualquer pagamento feito.",
        "Guarde a mensagem, os dados do remetente e qualquer comprovante de pagamento para seu registro.",
      ],
      fr: [
        "Ouvrez l'application officielle de votre banque ou regardez au dos de votre carte pour trouver le numéro fraude.",
        "Appelez ce numéro et expliquez la situation à votre banque. Demandez le blocage de tout paiement.",
        "Conservez le message, les coordonnées de l'expéditeur et toute référence de paiement pour votre signalement.",
      ],
      id: [
        "Buka aplikasi resmi bank Anda atau lihat bagian belakang kartu untuk menemukan nomor layanan penipuan.",
        "Hubungi nomor tersebut dan jelaskan kejadiannya kepada bank. Minta mereka menghentikan pembayaran.",
        "Simpan pesan, detail pengirim, dan nomor referensi pembayaran untuk laporan Anda.",
      ],
    },
  },

  // Last verified: 2026-11-30
  india: {
    code: "india",
    name: "India",
    contacts: [
      { label: "National cyber fraud helpline", phone: "1930" },
      {
        label: "Cyber Crime portal",
        url: "https://cybercrime.gov.in",
        urlLabel: "cybercrime.gov.in",
      },
    ],
    steps: [
      "Call 1930 and report the message as soon as you can.",
      "File a complaint on cybercrime.gov.in with screenshots and any payment details.",
      "Tell your bank and ask them to freeze or reverse the transfer.",
    ],
    stepsByLang: {
      en: [
        "Call 1930 and report the message as soon as you can.",
        "File a complaint on cybercrime.gov.in with screenshots and any payment details.",
        "Tell your bank and ask them to freeze or reverse the transfer.",
      ],
      hi: [
        "जितनी जल्दी हो सके 1930 पर कॉल करें और इस संदेश की रिपोर्ट करें।",
        "स्क्रीनशॉट और भुगतान विवरण के साथ cybercrime.gov.in पर शिकायत दर्ज करें।",
        "अपने बैंक को सूचित करें और ट्रांसफर को फ्रीज़ या वापस कराने के लिए कहें।",
      ],
      es: [
        "Llama al 1930 y reporta el mensaje lo antes posible.",
        "Presenta una denuncia en cybercrime.gov.in con capturas de pantalla y detalles del pago.",
        "Avisa a tu banco y pídele que congele o revierta la transferencia.",
      ],
      pt: [
        "Ligue para 1930 e denuncie a mensagem o quanto antes.",
        "Registre uma reclamação em cybercrime.gov.in com capturas de tela e dados do pagamento.",
        "Avise seu banco e peça para bloquear ou reverter a transferência.",
      ],
      fr: [
        "Appelez le 1930 et signalez le message dès que possible.",
        "Déposez plainte sur cybercrime.gov.in avec des captures d'écran et les détails de paiement.",
        "Prévenez votre banque et demandez-lui de bloquer ou d'annuler le virement.",
      ],
      id: [
        "Hubungi 1930 dan laporkan pesan ini secepat mungkin.",
        "Ajukan laporan di cybercrime.gov.in beserta tangkapan layar dan detail pembayaran.",
        "Beri tahu bank Anda dan minta untuk membekukan atau membatalkan transfer.",
      ],
    },
  },

  // Last verified: 2026-11-30
  us: {
    code: "us",
    name: "United States",
    contacts: [
      {
        label: "FTC fraud reporting",
        url: "https://reportfraud.ftc.gov",
        urlLabel: "ReportFraud.ftc.gov",
      },
      {
        label: "FBI Internet Crime Complaint Center",
        url: "https://www.ic3.gov",
        urlLabel: "ic3.gov",
      },
    ],
    steps: [
      "Report the message at ReportFraud.ftc.gov.",
      "File a complaint at ic3.gov if you lost money.",
      "Call your bank using the number on your card and ask them to stop the payment.",
    ],
    stepsByLang: {
      en: [
        "Report the message at ReportFraud.ftc.gov.",
        "File a complaint at ic3.gov if you lost money.",
        "Call your bank using the number on your card and ask them to stop the payment.",
      ],
      hi: [
        "संदेश की रिपोर्ट ReportFraud.ftc.gov पर करें।",
        "यदि पैसे का नुकसान हुआ है तो ic3.gov पर शिकायत दर्ज करें।",
        "अपने कार्ड पर दिए नंबर से बैंक को कॉल करें और भुगतान रोकने के लिए कहें।",
      ],
      es: [
        "Reporta el mensaje en ReportFraud.ftc.gov.",
        "Presenta una denuncia en ic3.gov si perdiste dinero.",
        "Llama a tu banco usando el número de tu tarjeta y pídele que detenga el pago.",
      ],
      pt: [
        "Denuncie a mensagem em ReportFraud.ftc.gov.",
        "Registre uma queixa em ic3.gov se você perdeu dinheiro.",
        "Ligue para o seu banco usando o número no cartão e peça para cancelar o pagamento.",
      ],
      fr: [
        "Signalez le message sur ReportFraud.ftc.gov.",
        "Déposez une plainte sur ic3.gov si vous avez perdu de l'argent.",
        "Appelez votre banque via le numéro au dos de votre carte et demandez de bloquer le paiement.",
      ],
      id: [
        "Laporkan pesan ini di ReportFraud.ftc.gov.",
        "Ajukan laporan di ic3.gov jika Anda kehilangan uang.",
        "Hubungi bank Anda menggunakan nomor di kartu dan minta untuk menghentikan pembayaran.",
      ],
    },
  },

  // Last verified: 2026-11-30
  uk: {
    code: "uk",
    name: "United Kingdom",
    contacts: [
      { label: "Bank scam helpline", phone: "159" },
      {
        label: "Action Fraud",
        url: "https://www.actionfraud.police.uk",
        urlLabel: "Action Fraud",
      },
    ],
    steps: [
      "Call 159 to reach your bank's scam-prevention team.",
      "Report the message to Action Fraud online or by phone.",
      "Tell your bank and keep any reference numbers they give you.",
    ],
    stepsByLang: {
      en: [
        "Call 159 to reach your bank's scam-prevention team.",
        "Report the message to Action Fraud online or by phone.",
        "Tell your bank and keep any reference numbers they give you.",
      ],
      hi: [
        "अपने बैंक की स्कैम-रोकथाम टीम तक पहुँचने के लिए 159 पर कॉल करें।",
        "इस संदेश की रिपोर्ट Action Fraud को ऑनलाइन या फ़ोन द्वारा करें।",
        "अपने बैंक को बताएँ और उनके द्वारा दिए गए किसी भी संदर्भ नंबर को सुरक्षित रखें।",
      ],
      es: [
        "Llama al 159 para comunicarte con el equipo antifraude de tu banco.",
        "Reporta el mensaje a Action Fraud en línea o por teléfono.",
        "Avisa a tu banco y guarda cualquier número de referencia que te den.",
      ],
      pt: [
        "Ligue para 159 para falar com a equipe antifraude do seu banco.",
        "Denuncie a mensagem à Action Fraud on-line ou por telefone.",
        "Avise seu banco e guarde todos os números de protocolo fornecidos.",
      ],
      fr: [
        "Appelez le 159 pour joindre l'équipe anti-arnaque de votre banque.",
        "Signalez le message à Action Fraud en ligne ou par téléphone.",
        "Informez votre banque et conservez tous les numéros de référence fournis.",
      ],
      id: [
        "Hubungi 159 untuk terhubung dengan tim pencegahan penipuan bank Anda.",
        "Laporkan pesan ini ke Action Fraud secara online atau melalui telepon.",
        "Beri tahu bank Anda dan simpan nomor referensi yang diberikan.",
      ],
    },
  },
};
