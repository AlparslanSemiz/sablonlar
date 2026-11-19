// `send_email` bağlamasının kullandığımız dar yüzü (workers-types'taki SendEmail ile uyumludur).
// Postaci adaptörü yalnız buna bağlıdır; testte sahte bağlama bu biçimi uygular, ağ ve gerçek e-posta yoktur.
export interface EpostaBaglamasi {
  send(mesaj: {
    from: string;
    to: string;
    replyTo?: string;
    subject: string;
    text: string;
  }): Promise<unknown>;
}

/** `RateLimit` bağlamasının dar yüzü (workers-types ile uyumlu). */
export interface HizBaglamasi {
  limit(secenek: { key: string }): Promise<{ success: boolean }>;
}
