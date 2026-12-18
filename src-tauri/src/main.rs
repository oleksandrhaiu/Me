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
use tauri::{AppHandle, Manager, State, Url, WebviewUrl, WebviewWindowBuilder, WindowEvent};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_window_state::StateFlags;

/// Свой сервер задают при сборке: ME_APP_URL=https://… npx @tauri-apps/cli build
const APP_URL: &str = match option_env!("ME_APP_URL") {
    Some(url) => url,
    None => "https://me-ivory-rho.vercel.app",
};
const NAME: &str = "Kunzite";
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

fn create_window(app: &AppHandle) -> tauri::Result<()> {
    let links = app.clone();
    let popups = app.clone();
    let window = WebviewWindowBuilder::new(app, WINDOW, WebviewUrl::External(app_url()))
        .title(NAME)
        .inner_size(1280.0, 840.0)
        .min_inner_size(390.0, 600.0)
        .theme(Some(tauri::Theme::Dark))
        // Цвет фона сайта: при запуске нет белой вспышки.
        .background_color(Color(0x14, 0x11, 0x1a, 0xff))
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
    window.build()?;
    Ok(())
}

fn create_tray(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Open Kunzite", true, None::<&str>)?;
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
        .invoke_handler(tauri::generate_handler![notify, set_menu, set_timer, version])
        .setup(|app| {
            // Сайту доступны только эти четыре команды, другим адресам — ничего.
            app.add_capability(
                CapabilityBuilder::new("site")
                    .local(false)
                    .remote(app_url().origin().ascii_serialization())
                    .window(WINDOW)
                    .permission("allow-notify")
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
