import { Duzen, Hatalar } from "../../platform/duzen";

type FormOzellikleri = { hatalar?: readonly string[]; eposta?: string };

// Saf görünümler: düz veri alır, HTML döner. Formlar JavaScript'siz çalışır (POST + yönlendirme).
function HesapFormu(p: { eylem: string; dugme: string; parolaOtomatik: string } & FormOzellikleri) {
  return (
    <form method="post" action={p.eylem}>
      <Hatalar hatalar={p.hatalar ?? []} />
      <label for="eposta">E-posta</label>
      <input
        id="eposta"
        name="eposta"
        type="email"
        autocomplete="email"
        required
        value={p.eposta ?? ""}
      />
      <label for="parola">Parola</label>
      <input id="parola" name="parola" type="password" autocomplete={p.parolaOtomatik} required />
      <button type="submit">{p.dugme}</button>
    </form>
  );
}

export function GirisSayfasi(p: FormOzellikleri) {
  return (
    <Duzen baslik="Giriş">
      <HesapFormu eylem="/giris" dugme="Giriş yap" parolaOtomatik="current-password" {...p} />
      <p>
        Hesabın yok mu? <a href="/kayit">Kayıt ol</a>
      </p>
    </Duzen>
  );
}

export function KayitSayfasi(p: FormOzellikleri) {
  return (
    <Duzen baslik="Kayıt">
      <HesapFormu eylem="/kayit" dugme="Kayıt ol" parolaOtomatik="new-password" {...p} />
      <p>Parola en az 10 karakter olmalı.</p>
    </Duzen>
  );
}
