fn main() {
    // Для каждой команды Tauri заводит разрешение allow-…, без него сайт её не вызовет.
    let commands = tauri_build::AppManifest::new().commands(&["notify", "set_color", "set_icon", "set_menu", "set_timer", "version"]);
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(commands))
        .expect("сборка Tauri не настроилась");
    println!("cargo:rerun-if-env-changed=ME_APP_URL");
}
