fn main() {
    let mut windows = tauri_build::WindowsAttributes::new();
    // `tauri dev` starts the app from the terminal's own rights, which fails if the app demands more.
    if !tauri_build::is_dev() {
        windows = windows.app_manifest(include_str!("windows-app-manifest.xml"));
    }
    tauri_build::try_build(tauri_build::Attributes::new().windows_attributes(windows))
        .expect("failed to run tauri-build");
}
