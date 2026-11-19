import { Duzen, Hatalar } from "../../platform/duzen";
import { METIN_MAKS, type Not } from "./core";

type Ozellikler = { eposta: string; notlar: readonly Not[]; hatalar?: readonly string[] };

// Saf görünüm: liste, ekleme formu ve satır başına silme formu (JavaScript'siz çalışır).
export function NotlarSayfasi({ eposta, notlar, hatalar }: Ozellikler) {
  return (
    <Duzen baslik="Notlarım" kullanici={eposta}>
      <form method="post" action="/notlar">
        <Hatalar hatalar={hatalar ?? []} />
        <label for="metin">Yeni not</label>
        <textarea id="metin" name="metin" maxlength={METIN_MAKS} required rows={3} />
        <button type="submit">Ekle</button>
      </form>
      {notlar.length === 0 ? (
        <p>Henüz not yok.</p>
      ) : (
        <ul class="notlar">
          {notlar.map((n) => (
            <li>
              <p>{n.metin}</p>
              <form method="post" action={`/notlar/${n.id}/sil`} class="satir-ici">
                <button type="submit" aria-label={`Sil: ${n.metin.slice(0, 40)}`}>
                  Sil
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </Duzen>
  );
}
