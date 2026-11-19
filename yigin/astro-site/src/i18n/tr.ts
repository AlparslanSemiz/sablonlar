// Türkçe çeviri: tip kaynağıdır (`Ceviri`). en.ts ve de.ts bu tiple aynı anahtarlara
// zorlanır: eksik ya da fazla anahtar `npm run tip` (astro check) ile derlemeyi kırar.
export const tr = {
  dilAdi: "Türkçe",
  atla: "İçeriğe geç",
  gezinti: {
    etiket: "Ana gezinti",
    ana: "Ana sayfa",
    iletisim: "İletişim",
    dilSec: "Dil seçimi",
  },
  altBilgi: {
    etiket: "Yasal bağlantılar",
    impressum: "Impressum (yasal bilgi)",
    datenschutz: "Gizlilik (Datenschutz)",
  },
  ana: {
    seoBaslik: "Ana sayfa",
    seoAciklama: "Çok dilli, hızlı ve çerezsiz web sitesi. Bu metni kendi içeriğinle değiştir.",
    baslik: "Hoş geldiniz",
    giris: "Bu, şablondan üretilmiş çok dilli bir sitedir. Metinleri src/i18n altında düzenle.",
    iletisimeGit: "Bize yazın",
  },
  iletisim: {
    seoBaslik: "İletişim",
    seoAciklama: "İletişim formu: mesajınızı yazın, e-posta adresi paylaşmadan bize ulaşsın.",
    baslik: "İletişim",
    giris: "Mesajınız doğrudan bize ulaşır. Yanıt istiyorsanız e-posta adresinizi yazın.",
    ad: "Adınız",
    eposta: "E-posta (yanıt için, isteğe bağlı)",
    mesaj: "Mesajınız",
    gonder: "Gönder",
    dogrulama: "Robot olmadığınızı doğrulayın",
    jsGerekli:
      "Spam koruması (Cloudflare Turnstile) doğrulama için JavaScript ister. Göndermek için JavaScript'i açın.",
    gonderildi: "Teşekkürler, mesajınız alındı.",
    dogrulamaHatasi: "Doğrulama başarısız oldu. Lütfen tekrar deneyin.",
    gecersiz: "Mesaj geçersiz: adı, geçerli bir e-posta ve en az 10 karakterlik bir mesaj yazın.",
    cokFazla: "Çok fazla deneme yapıldı. Biraz bekleyip tekrar deneyin.",
    hata: "Şu anda gönderilemedi. Lütfen daha sonra tekrar deneyin.",
    balKovasi: "Bu alanı boş bırakın",
  },
  impressum: {
    seoBaslik: "Impressum",
    seoAciklama: "Yasal bilgi: sağlayıcı ve içerikten sorumlu kişi.",
    baslik: "Impressum (yasal bilgi)",
    saglayici: "Hizmet sağlayıcı ve içerikten sorumlu",
    adres: "Adres",
    iletisim: "İletişim",
    iletisimMetni: "Elektronik iletişim için iletişim formunu kullanın.",
    uyari: "Bu sayfadaki bilgiler site sahibinin sorumluluğundadır.",
  },
  datenschutz: {
    seoBaslik: "Gizlilik",
    seoAciklama: "Kişisel verilerin işlenmesi: iletişim formu, barındırma, çerezler.",
    baslik: "Gizlilik bildirimi (Datenschutz)",
    sorumluBaslik: "Veri sorumlusu",
    barindirmaBaslik: "Barındırma",
    barindirma:
      "Site Cloudflare altyapısında barındırılır. Bağlantı sırasında IP adresi ve tarayıcı bilgisi güvenlik ve işletim amacıyla kısa süre işlenir.",
    cerezBaslik: "Çerezler",
    cerez: "Bu site çerez kullanmaz ve tarayıcınıza izleme verisi yazmaz.",
    formBaslik: "İletişim formu",
    form: "Formda yazdığınız ad, e-posta ve mesaj yalnızca mesajınızı yanıtlamak için işlenir; e-posta yoluyla site sahibine iletilir ve sunucuda saklanmaz. Spam koruması için Cloudflare Turnstile ve hız sınırı kullanılır (IP adresiniz doğrulama için Cloudflare'e gider).",
    analitikBaslik: "Ölçüm",
    analitik:
      "Etkinleştirildiğinde Cloudflare Web Analytics çerezsiz ve kişi bazlı izleme yapmadan toplu ziyaret sayısı ölçer.",
    beklemeBaslik: "Bekleme listesi",
    bekleme:
      "Bekleme listesine e-posta adresinizi yazarsanız adres yalnızca sizi bilgilendirmek için, Avrupa Birliği veri bölgesindeki veritabanında saklanır. Kaydınız çift onayla etkinleşir; onaylamazsanız süre sonunda silinir. Her e-postadaki bağlantıyla çıkabilir ve verinizi sildirebilirsiniz.",
    haklarBaslik: "Haklarınız",
    haklar:
      "Verilerinize erişme, düzeltme, silme, işlemeyi kısıtlama, itiraz ve taşınabilirlik haklarına sahipsiniz; ayrıca yetkili veri koruma kurumuna şikâyet edebilirsiniz.",
  },
  hata404: {
    seoBaslik: "Sayfa bulunamadı",
    seoAciklama: "Aradığınız sayfa bulunamadı.",
    baslik: "Sayfa bulunamadı",
    metin: "Aradığınız sayfa yok ya da taşınmış olabilir.",
    anaSayfa: "Ana sayfaya dön",
  },
};

export type Ceviri = typeof tr;
