//! Окно для Mac. Внутри открыт тот же сайт, поэтому дизайн и обновления у них общие.
//! Своё здесь только то, чего сайт не умеет: таймер в строке меню, системные уведомления
//! и вход через обычный браузер (внутри приложений Google его не разрешает).

use std::sync::atomic::{AtomicU64, Ordering};
use std::time::{Duration, SystemTime};

use tauri::ipc::CapabilityBuilder;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::utils::config::{BackgroundThrottlingPolicy, Color};
use tauri::webview::NewWindowResponse;
use tauri::{
    AppHandle, Manager, RunEvent, State, TitleBarStyle, Url, WebviewUrl, WebviewWindowBuilder,
    WindowEvent,
};
use tauri_plugin_deep_link::DeepLinkExt;
use tauri_plugin_notification::NotificationExt;
use tauri_plugin_opener::OpenerExt;
use tauri_plugin_window_state::StateFlags;

/// Свой сервер задают при сборке: ME_APP_URL=https://… npx @tauri-apps/cli build
const APP_URL: &str = match option_env!("ME_APP_URL") {
    Some(url) => url,
    None => "https://me-ivory-rho.vercel.app",
};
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

/// Время в строке меню. Секунды присылает сайт: он сверяет часы с сервером. Здесь от них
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
    let _ = tray.set_title(Some(text.unwrap_or_default()));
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
    WebviewWindowBuilder::new(app, WINDOW, WebviewUrl::External(app_url()))
        .title("Me")
        .inner_size(1280.0, 840.0)
        .min_inner_size(390.0, 600.0)
        .title_bar_style(TitleBarStyle::Transparent)
        .hidden_title(true)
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
        })
        .build()?;
    Ok(())
}

fn create_tray(app: &AppHandle) -> tauri::Result<()> {
    let open = MenuItem::with_id(app, "open", "Открыть Me", true, None::<&str>)?;
    let reload = MenuItem::with_id(app, "reload", "Обновить", true, None::<&str>)?;
    let quit = MenuItem::with_id(app, "quit", "Выйти", true, None::<&str>)?;
    TrayIconBuilder::with_id(TRAY)
        .icon(tauri::include_image!("icons/tray.png"))
        .icon_as_template(true)
        .menu(&Menu::with_items(app, &[&open, &reload, &quit])?)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "open" => show_window(app),
            "reload" => {
                if let Some(window) = app.get_webview_window(WINDOW) {
                    let _ = window.navigate(app_url());
                }
                show_window(app);
            }
            "quit" => app.exit(0),
            _ => {}
        })
        .build(app)?;
    Ok(())
}

fn main() {
    tauri::Builder::default()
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
        .invoke_handler(tauri::generate_handler![notify, set_timer])
        .setup(|app| {
            // Сайту доступны только эти две команды, другим адресам — ничего.
            app.add_capability(
                CapabilityBuilder::new("site")
                    .local(false)
                    .remote(app_url().origin().ascii_serialization())
                    .window(WINDOW)
                    .permission("allow-notify")
                    .permission("allow-set-timer"),
            )?;
            let handle = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                for url in event.urls() {
                    finish_login(&handle, &url);
                }
            });
            create_tray(app.handle())?;
            create_window(app.handle())?;
            Ok(())
        })
        // Крестик прячет окно, таймер остаётся в строке меню. Совсем выйти — ⌘Q.
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .build(tauri::generate_context!())
        .expect("приложение не запустилось")
        .run(|app, event| {
            if let RunEvent::Reopen { .. } = event {
                show_window(app);
            }
        });
}
