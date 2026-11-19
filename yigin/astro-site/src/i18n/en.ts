import type { Ceviri } from "./tr";

export const en = {
  dilAdi: "English",
  atla: "Skip to content",
  gezinti: {
    etiket: "Main navigation",
    ana: "Home",
    iletisim: "Contact",
    dilSec: "Language selection",
  },
  altBilgi: {
    etiket: "Legal links",
    impressum: "Impressum (legal notice)",
    datenschutz: "Privacy (Datenschutz)",
  },
  ana: {
    seoBaslik: "Home",
    seoAciklama: "A multilingual, fast, cookie-free website. Replace this text with your content.",
    baslik: "Welcome",
    giris: "This is a multilingual site generated from a template. Edit the texts under src/i18n.",
    iletisimeGit: "Write to us",
  },
  iletisim: {
    seoBaslik: "Contact",
    seoAciklama:
      "Contact form: write your message and it reaches us without sharing an email address.",
    baslik: "Contact",
    giris: "Your message reaches us directly. If you want a reply, enter your email address.",
    ad: "Your name",
    eposta: "Email (for a reply, optional)",
    mesaj: "Your message",
    gonder: "Send",
    dogrulama: "Verify that you are not a robot",
    jsGerekli:
      "Spam protection (Cloudflare Turnstile) needs JavaScript to verify. Enable JavaScript to send.",
    gonderildi: "Thank you, your message has been received.",
    dogrulamaHatasi: "Verification failed. Please try again.",
    gecersiz:
      "Invalid message: enter a name, a valid email and a message of at least 10 characters.",
    cokFazla: "Too many attempts. Please wait a moment and try again.",
    hata: "Could not be sent right now. Please try again later.",
    balKovasi: "Leave this field empty",
  },
  impressum: {
    seoBaslik: "Impressum",
    seoAciklama: "Legal notice: provider and person responsible for the content.",
    baslik: "Impressum (legal notice)",
    saglayici: "Service provider and responsible for content",
    adres: "Address",
    iletisim: "Contact",
    iletisimMetni: "For electronic contact please use the contact form.",
    uyari: "The information on this page is the responsibility of the site owner.",
  },
  datenschutz: {
    seoBaslik: "Privacy",
    seoAciklama: "How personal data is processed: contact form, hosting, cookies.",
    baslik: "Privacy notice (Datenschutz)",
    sorumluBaslik: "Controller",
    barindirmaBaslik: "Hosting",
    barindirma:
      "The site is hosted on Cloudflare infrastructure. When you connect, your IP address and browser details are processed briefly for security and operation.",
    cerezBaslik: "Cookies",
    cerez: "This site uses no cookies and stores no tracking data in your browser.",
    formBaslik: "Contact form",
    form: "The name, email and message you enter are processed only to answer your message; they are forwarded to the site owner by email and not stored on the server. Cloudflare Turnstile and a rate limit protect against spam (your IP address goes to Cloudflare for verification).",
    analitikBaslik: "Measurement",
    analitik:
      "When enabled, Cloudflare Web Analytics counts visits in aggregate without cookies and without tracking individuals.",
    beklemeBaslik: "Waiting list",
    bekleme:
      "If you enter your email address on the waiting list, it is stored only to inform you, in a database in the European Union data region. Your entry becomes active through double opt-in; if you do not confirm, it is deleted after a period. You can unsubscribe and have your data deleted through the link in every email.",
    haklarBaslik: "Your rights",
    haklar:
      "You have the rights of access, rectification, erasure, restriction, objection and data portability, and you may complain to the competent data protection authority.",
  },
  hata404: {
    seoBaslik: "Page not found",
    seoAciklama: "The page you are looking for was not found.",
    baslik: "Page not found",
    metin: "The page you are looking for does not exist or may have moved.",
    anaSayfa: "Back to the home page",
  },
} satisfies Ceviri;
