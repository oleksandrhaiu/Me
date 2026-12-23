//! Окно для Mac и Windows. Внутри открыт тот же сайт, поэтому дизайн и обновления у них общие.
//! Своё здесь только то, чего сайт не умеет: таймер и меню в строке меню (на Windows — на панели задач),
//! системные уведомления и вход через обычный браузер (внутри приложений Google его не разрешает).

// Без этого на Windows рядом открывалось бы чёрное окно консоли.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, SystemTime};

use tauri::ipc::CapabilityBuilder;
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::utils::config::{BackgroundThrottlingPolicy, Color};
use tauri::webview::NewWindowResponse;
use tauri::{AppHandle, Manager, State, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_window_state::StateFlags;

/// Свой сервер задают при сборке: ME_APP_URL=https://… npx @tauri-apps/cli build
const APP_URL: &str = match option_env!("ME_APP_URL") {
    Some(url) => url,
    None => "https://gloria-day.vercel.app",
};
const NAME: &str = "Gloria";
/// Фон основной темы: таким окно видно, пока сайт не прислал свой.
const BACKGROUND: Color = Color(0x0e, 0x13, 0x18, 0xff);
const WINDOW: &str = "main";
const TRAY: &str = "tray";

fn app_url() -> Url {
    APP_URL.parse().expect("ME_APP_URL — это адрес сайта")
}

/// Номер последнего таймера: прошлый отсчёт видит, что он уже не нужен, и останавливается.
#[derive(Default)]
struct Timer(AtomicU64);

/// Системное уведомление.
#[tauri::command]
fn notify(app: AppHandle, title: String, body: Option<String>) -> Result<(), String> {
    let mut notification = app.notification().builder().title(title);
    if let Some(body) = body {
        notification = notification.body(body);
    }
    notification.show().map_err(|error| error.to_string())
}

/// Пункт меню значка от сайта. id «-» — черта.
#[derive(serde::Deserialize)]
struct MenuEntry {
    id: String,
    label: String,
    #[serde(default = "enabled")]
    enabled: bool,
}

fn enabled() -> bool {
    true
}

/// Меню значка собирает сайт: что идёт сейчас и что с этим сделать. Нажатие уходит обратно
/// на страницу событием kunzite-menu. Открыть, Обновить и Выйти обрабатываются здесь.
#[tauri::command]
fn set_menu(app: AppHandle, items: Vec<MenuEntry>) -> Result<(), String> {
    let tray = app.tray_by_id(TRAY).ok_or("нет значка")?;
    let build = || -> tauri::Result<Menu<tauri::Wry>> {
        let menu = Menu::new(&app)?;
        for item in &items {
            if item.id == "-" {
                menu.append(&PredefinedMenuItem::separator(&app)?)?;
            } else {
                let entry =
                    MenuItem::with_id(&app, item.id.as_str(), &item.label, item.enabled, None::<&str>)?;
                menu.append(&entry)?;
            }
        }
        Ok(menu)
    };
    let menu = build().map_err(|error| error.to_string())?;
    tray.set_menu(Some(menu)).map_err(|error| error.to_string())
}

/// Цвет фона сайта, «#0e1318»: полоса сверху окна того же цвета, что и тема.
#[tauri::command]
fn set_color(app: AppHandle, color: String) -> Result<(), String> {
    let hex = color.strip_prefix('#').filter(|hex| hex.len() == 6).ok_or("не цвет")?;
    let all = u32::from_str_radix(hex, 16).map_err(|error| error.to_string())?;
    if let Some(window) = app.get_webview_window(WINDOW) {
        paint(&window, Color((all >> 16) as u8, (all >> 8) as u8, all as u8, 0xff));
    }
    Ok(())
}

/// На Mac полоса прозрачная, под ней виден фон окна. На Windows 11 её красит система по нашей
/// просьбе, а Windows 10 так не умеет: там полоса остаётся обычной тёмной.
fn paint(window: &WebviewWindow, color: Color) {
    let _ = window.set_background_color(Some(color));
    // Подпись и кнопки окна на светлой полосе тёмные, на тёмной — белые.
    let light = color.0 as u32 + color.1 as u32 + color.2 as u32 > 3 * 128;
    let _ = window.set_theme(Some(if light { tauri::Theme::Light } else { tauri::Theme::Dark }));
    #[cfg(windows)]
    {
        use std::ffi::c_void;
        #[link(name = "dwmapi")]
        extern "system" {
            fn DwmSetWindowAttribute(window: *mut c_void, key: u32, value: *const c_void, size: u32) -> i32;
        }
        const DWMWA_CAPTION_COLOR: u32 = 35;
        // У Windows порядок обратный: 0x00bbggrr.
        let value = u32::from_le_bytes([color.0, color.1, color.2, 0]);
        if let Ok(handle) = window.hwnd() {
            unsafe {
                DwmSetWindowAttribute(
                    handle.0 as *mut c_void,
                    DWMWA_CAPTION_COLOR,
                    &value as *const u32 as *const c_void,
                    4,
                );
            }
        }
    }
}

/// Больше картинка для иконки не бывает: сайт рисует её 512 на 512.
const MAX_ICON: usize = 1024 * 1024;

/// Выбранная иконка лежит рядом с настройками окна: при запуске она встаёт сразу, до ответа сайта.
fn icon_file(app: &AppHandle) -> tauri::Result<std::path::PathBuf> {
    Ok(app.path().app_config_dir()?.join("icon.png"))
}

/// Иконка в Dock или на панели задач, картинка PNG. Без неё возвращается обычная.
#[tauri::command]
fn set_icon(app: AppHandle, png: Option<Vec<u8>>) -> Result<(), String> {
    let file = icon_file(&app).map_err(|error| error.to_string())?;
    if let Some(png) = &png {
        if png.len() > MAX_ICON {
            return Err("картинка слишком большая".into());
        }
        // Не картинку не сохраняем: иначе приложение спотыкалось бы о неё при каждом запуске.
        tauri::image::Image::from_bytes(png).map_err(|error| error.to_string())?;
        if let Some(folder) = file.parent() {
            std::fs::create_dir_all(folder).map_err(|error| error.to_string())?;
        }
        std::fs::write(&file, png).map_err(|error| error.to_string())?;
    } else if file.exists() {
        std::fs::remove_file(&file).map_err(|error| error.to_string())?;
    }
    show_icon(&app, png).map_err(|error| error.to_string())
}

/// На Mac меняется иконка в Dock, на Windows — у окна и на панели задач. Только пока приложение
/// запущено: файлы самого приложения не трогаем, на них стоит подпись.
#[cfg(target_os = "macos")]
fn show_icon(app: &AppHandle, png: Option<Vec<u8>>) -> tauri::Result<()> {
    app.run_on_main_thread(move || {
        use objc2::{AnyThread, MainThreadMarker};
        use objc2_app_kit::{NSApplication, NSImage};
        use objc2_foundation::NSData;
        let Some(main) = MainThreadMarker::new() else {
            return;
        };
        let image = png.and_then(|png| NSImage::initWithData(NSImage::alloc(), &NSData::with_bytes(&png)));
        // Без картинки macOS возвращает иконку из самого приложения.
        unsafe { NSApplication::sharedApplication(main).setApplicationIconImage(image.as_deref()) };
    })
}

#[cfg(not(target_os = "macos"))]
fn show_icon(app: &AppHandle, png: Option<Vec<u8>>) -> tauri::Result<()> {
    let icon = match &png {
        Some(png) => Some(tauri::image::Image::from_bytes(png)?),
        None => app.default_window_icon().cloned(),
    };
    if let (Some(window), Some(icon)) = (app.get_webview_window(WINDOW), icon) {
        window.set_icon(icon)?;
    }
    Ok(())
}

/// Номер версии: по нему сайт понимает, что пора обновиться.
#[tauri::command]
fn version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

/// Время таймера. Секунды присылает сайт: он сверяет часы с сервером. Здесь от них
/// только отсчитываем, вниз или вверх. Без секунд таймер исчезает.
#[tauri::command]
fn set_timer(app: AppHandle, timer: State<'_, Timer>, seconds: Option<i64>, down: bool) {
    let id = timer.0.fetch_add(1, Ordering::SeqCst) + 1;
    let Some(from) = seconds else {
        return show_time(&app, None);
    };
    let started = SystemTime::now();
    std::thread::spawn(move || {
        while app.state::<Timer>().0.load(Ordering::SeqCst) == id {
            let passed = started.elapsed().unwrap_or_default().as_secs() as i64;
            let left = if down { from - passed } else { from + passed };
            show_time(&app, Some(left.max(0)));
            if left <= 0 && down {
                break;
            }
            std::thread::sleep(Duration::from_secs(1));
        }
    });
}

fn show_time(app: &AppHandle, seconds: Option<i64>) {
    let Some(tray) = app.tray_by_id(TRAY) else {
        return;
    };
    let text = seconds.map(|all| {
        let (hours, minutes, seconds) = (all / 3600, all / 60 % 60, all % 60);
        if hours > 0 {
            format!("{hours}:{minutes:02}:{seconds:02}")
        } else {
            format!("{minutes}:{seconds:02}")
        }
    });
    // Пустая строка, а не None: так macOS точно убирает прошлый текст.
    #[cfg(target_os = "macos")]
    let _ = tray.set_title(Some(text.unwrap_or_default()));
    // Рядом с часами Windows текст не показывает: время стоит в названии окна на панели задач
    // и в подсказке значка.
    #[cfg(not(target_os = "macos"))]
    {
        let title = text.map_or(NAME.to_string(), |time| format!("{time} · {NAME}"));
        let _ = tray.set_tooltip(Some(&title));
        if let Some(window) = app.get_webview_window(WINDOW) {
            let _ = window.set_title(&title);
        }
    }
}

fn show_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(WINDOW) {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// Чужие адреса открывает обычный браузер. Другие схемы (file:, свои у программ) не трогаем.
fn open_outside(app: &AppHandle, url: &Url) {
    let mut target = url.clone();
    // Вход через Google открываем через свой сайт: он запомнит, что код нужно вернуть сюда.
    if url.path() == "/auth/v1/authorize" {
        target = app_url();
        target.set_path("/auth/app/start");
        target.query_pairs_mut().append_pair("to", url.as_str());
    }
    if matches!(target.scheme(), "http" | "https" | "mailto") {
        let _ = app.opener().open_url(target.as_str(), None::<&str>);
    }
}

/// Браузер вернул код входа. Обменять его может только это окно: пара к коду лежит в его cookie.
fn finish_login(app: &AppHandle, link: &Url) {
    if link.host_str() != Some("auth") {
        return;
    }
    let Some((_, code)) = link.query_pairs().find(|(name, _)| name == "code") else {
        return;
    };
    let mut target = app_url();
    target.set_path("/auth/confirm");
    target.query_pairs_mut().append_pair("code", &code);
    if let Some(window) = app.get_webview_window(WINDOW) {
        let _ = window.navigate(target);
    }
    show_window(app);
}

/// WebKit рисует страницы около 60 кадров в секунду и на быстрых экранах. Открытой настройки для
/// этого нет, поэтому выключаем закрытую. Нет её в этой macOS — остаётся как было.
#[cfg(target_os = "macos")]
fn unlock_frames(window: &WebviewWindow) {
    use objc2::rc::Retained;
    use objc2::runtime::{AnyClass, AnyObject};
    use objc2::{msg_send, sel};
    use objc2_foundation::{NSArray, NSString};
    let _ = window.with_webview(|webview| unsafe {
        let view: *mut AnyObject = webview.inner().cast();
        let Some(class) = AnyClass::get(c"WKPreferences") else {
            return;
        };
        let known: bool = msg_send![class, respondsToSelector: sel!(_features)];
        let settable = class.instance_method(sel!(_setEnabled:forFeature:)).is_some();
        if view.is_null() || !known || !settable {
            return;
        }
        let configuration: Retained<AnyObject> = msg_send![view, configuration];
        let preferences: Retained<AnyObject> = msg_send![&configuration, preferences];
        let features: Retained<NSArray<AnyObject>> = msg_send![class, _features];
        for feature in features.iter() {
            let key: Retained<NSString> = msg_send![&feature, key];
            if key.to_string() == "PreferPageRenderingUpdatesNear60FPSEnabled" {
                let _: () = msg_send![&preferences, _setEnabled: false, forFeature: &*feature];
            }
        }
    });
}

fn create_window(app: &AppHandle) -> tauri::Result<()> {
    let links = app.clone();
    let popups = app.clone();
    let window = WebviewWindowBuilder::new(app, WINDOW, WebviewUrl::External(app_url()))
        .title(NAME)
        .inner_size(1280.0, 840.0)
        .min_inner_size(390.0, 600.0)
        .theme(Some(tauri::Theme::Dark))
        // Цвет фона сайта: при запуске нет белой вспышки.
        .background_color(BACKGROUND)
        // Таймеры идут и в спрятанном окне, иначе уведомления опоздают.
        .background_throttling(BackgroundThrottlingPolicy::Disabled)
        // Дела перетаскивают внутри страницы, системный обработчик этому мешает.
        .disable_drag_drop_handler()
        .on_navigation(move |url| {
            let inside = url.origin() == app_url().origin() || url.scheme() == "about";
            if !inside {
                open_outside(&links, url);
            }
            inside
        })
        .on_new_window(move |url, _features| {
            open_outside(&popups, &url);
            NewWindowResponse::Deny
        });
    #[cfg(target_os = "macos")]
    let window = window
        .title_bar_style(tauri::TitleBarStyle::Transparent)
        .hidden_title(true);
    // То же, что background_throttling: на Windows он не действует. Свои параметры заменяют
    // обычные, поэтому здесь и они.
    #[cfg(windows)]
    let window = window.additional_browser_args(
        "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,IntensiveWakeUpThrottling \
         --autoplay-policy=no-user-gesture-required --disable-background-timer-throttling \
         --disable-renderer-backgrounding --disable-backgrounding-occluded-windows",
    );
    let window = window.build()?;
    paint(&window, BACKGROUND);
    #[cfg(target_os = "macos")]
    unlock_frames(&window);
    Ok(())
}

fn create_tray(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open Gloria", true, None::<&str>)?;
    let reload = MenuItem::with_id(app, "reload", "Reload", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
    let tray = TrayIconBuilder::with_id(TRAY);
    #[cfg(target_os = "macos")]
    let tray = tray.icon_templated(tauri::include_image!("icons/tray.png"));
    // На Windows нажатие открывает окно, а меню — правая кнопка.
    #[cfg(not(target_os = "macos"))]
    let tray = {
        use tauri::tray::{MouseButton, MouseButtonState, TrayIconEvent};
        tray.icon(tauri::include_image!("icons/tray-windows.png"))
            .tooltip(NAME)
            .show_menu_on_left_click(false)
            .on_tray_icon_event(|tray, event| {
                if let TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                } = event
                {
                    show_window(tray.app_handle());
                }
            })
    };
    tray.menu(&Menu::with_items(app, &[&open, &reload, &quit])?)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show_window(app),
            "reload" => {
                if let Some(window) = app.get_webview_window(WINDOW) {
                    let _ = window.navigate(app_url());
                }
                show_window(app);
            }
            "quit" => app.exit(0),
            other => {
                if let Some(window) = app.get_webview_window(WINDOW) {
                    let id = serde_json::to_string(other).unwrap_or_default();
                    let _ = window.eval(&format!(
                        "window.dispatchEvent(new CustomEvent('kunzite-menu', {{ detail: {id} }}))"
                    ));
                }
            }
        })
        .build(app)?;
    Ok(())
}

fn main() {
    let builder = tauri::Builder::default();
    // Должен стоять первым. Ссылку входа он сам передаёт в on_open_url.
    #[cfg(windows)]
    let builder = builder.plugin(tauri_plugin_single_instance::init(|app, _args, _dir| {
        show_window(app);
    }));
    builder
        .plugin(tauri_plugin_deep_link::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        // Видимость не запоминаем: иначе после выхода из строки меню окно не покажется.
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_state_flags(StateFlags::all() - StateFlags::VISIBLE)
                .build(),
        )
        .manage(Timer::default())
        .invoke_handler(tauri::generate_handler![notify, set_color, set_icon, set_menu, set_timer, version])
        .setup(|app| {
            // Сайту доступны только эти шесть команд, другим адресам — ничего.
            app.add_capability(
                CapabilityBuilder::new("site")
                    .local(false)
                    .remote(app_url().origin().ascii_serialization())
                    .window(WINDOW)
                    .permission("allow-notify")
                    .permission("allow-set-color")
                    .permission("allow-set-icon")
                    .permission("allow-set-menu")
                    .permission("allow-set-timer")
                    .permission("allow-version"),
            )?;
            let handle = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                for url in event.urls() {
                    finish_login(&handle, &url);
                }
            });
            create_tray(app.handle())?;
            create_window(app.handle())?;
            if let Ok(png) = std::fs::read(icon_file(app.handle())?) {
                let _ = show_icon(app.handle(), Some(png));
            }
            // Приложение закрыли, пока человек входил в браузере: ссылка его и запустила.
            #[cfg(windows)]
            for url in app.deep_link().get_current()?.unwrap_or_default() {
                finish_login(app.handle(), &url);
            }
            Ok(())
        })
        // Крестик прячет окно, приложение остаётся в строке меню или у часов. Совсем выйти — ⌘Q
        // или «Выйти» в меню значка.
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("приложение не запустилось")
        .run(|_app, _event| {
            // Нажали на значок в Dock.
            #[cfg(target_os = "macos")]
            if let tauri::RunEvent::Reopen { .. } = _event {
                show_window(_app);
            }
        });
}
