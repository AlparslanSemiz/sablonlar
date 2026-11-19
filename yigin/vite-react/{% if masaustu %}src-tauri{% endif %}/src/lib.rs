//! Ince Tauri kabuğu: dar bir yerel depo (`depo_*` komutları, yalnız uygulama veri klasörü) ve resmî
//! `updater` + `process` eklentileri. Başka dosya, ağ ya da kabuk erişimi yoktur (capabilities/).

use std::fs;
use std::path::PathBuf;
use tauri::Manager;

/// Anahtar dosya adı olur: yalnız harf, rakam, nokta, tire ve alt çizgi; yol ayracı ve ".." yok.
fn depo_yolu(uygulama: &tauri::AppHandle, anahtar: &str) -> Result<PathBuf, String> {
    let gecerli = !anahtar.is_empty()
        && anahtar.len() <= 200
        && !anahtar.contains("..")
        && anahtar
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'));
    if !gecerli {
        return Err("gecersiz depo anahtari".into());
    }
    let klasor = uygulama
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("depo");
    fs::create_dir_all(&klasor).map_err(|e| e.to_string())?;
    Ok(klasor.join(anahtar))
}

#[tauri::command]
fn depo_oku(uygulama: tauri::AppHandle, anahtar: String) -> Result<Option<String>, String> {
    let yol = depo_yolu(&uygulama, &anahtar)?;
    match fs::read_to_string(&yol) {
        Ok(metin) => Ok(Some(metin)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Önce geçici dosyaya yazılır, sonra yerine taşınır: yarım yazılmış veri asıl dosyayı bozmaz.
#[tauri::command]
fn depo_yaz(uygulama: tauri::AppHandle, anahtar: String, metin: String) -> Result<(), String> {
    let yol = depo_yolu(&uygulama, &anahtar)?;
    let mut gecici = yol.clone().into_os_string();
    gecici.push(".gecici");
    let gecici = PathBuf::from(gecici);
    fs::write(&gecici, metin).map_err(|e| e.to_string())?;
    fs::rename(&gecici, &yol).map_err(|e| e.to_string())
}

#[tauri::command]
fn depo_sil(uygulama: tauri::AppHandle, anahtar: String) -> Result<(), String> {
    let yol = depo_yolu(&uygulama, &anahtar)?;
    match fs::remove_file(&yol) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![depo_oku, depo_yaz, depo_sil])
        .run(tauri::generate_context!())
        .expect("tauri uygulamasi baslatilamadi");
}
