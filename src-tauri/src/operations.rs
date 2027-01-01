//! Quick controls: radios, microphone, screen brightness, sleep and hibernate.

use crate::run_native;
use std::os::windows::process::CommandExt;
use windows::core::w;
use windows::Devices::Radios::{Radio, RadioAccessStatus, RadioKind, RadioState};
use windows::Win32::Foundation::{CloseHandle, HANDLE};
use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
use windows::Win32::Media::Audio::{eCapture, eCommunications, eConsole, IMMDeviceEnumerator, MMDeviceEnumerator};
use windows::Win32::Security::{AdjustTokenPrivileges, LookupPrivilegeValueW, LUID_AND_ATTRIBUTES, SE_PRIVILEGE_ENABLED, TOKEN_ADJUST_PRIVILEGES, TOKEN_PRIVILEGES};
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};
use windows::Win32::System::Power::SetSuspendState;
use windows::Win32::System::Threading::{GetCurrentProcess, OpenProcessToken, CREATE_NO_WINDOW};
use wmi::WMIConnection;

/// `None` means this PC has no such device.
#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OperationsSnapshot {
    wifi: Option<bool>,
    bluetooth: Option<bool>,
    microphone: Option<bool>,
    brightness: Option<u8>,
}

#[derive(Clone, Copy, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum RadioName { Wifi, Bluetooth }

impl RadioName {
    fn kind(self) -> RadioKind {
        match self { Self::Wifi => RadioKind::WiFi, Self::Bluetooth => RadioKind::Bluetooth }
    }
}

fn radios() -> windows::core::Result<Vec<Radio>> {
    let radios = Radio::GetRadiosAsync()?.join()?;
    (0..radios.Size()?).map(|index| radios.GetAt(index)).collect()
}

fn find_radio(radios: &[Radio], name: RadioName) -> Option<&Radio> {
    radios.iter().find(|radio| radio.Kind().is_ok_and(|kind| kind == name.kind()))
}

/// Calls and recordings can use different default devices, so both are covered.
fn default_microphones() -> windows::core::Result<Vec<IAudioEndpointVolume>> {
    unsafe {
        let enumerator: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL)?;
        [eConsole, eCommunications].into_iter()
            .filter_map(|role| enumerator.GetDefaultAudioEndpoint(eCapture, role).ok())
            .map(|device| device.Activate(CLSCTX_ALL, None))
            .collect()
    }
}

fn microphone_enabled() -> Option<bool> {
    let states: Vec<bool> = default_microphones().ok()?.iter()
        .filter_map(|microphone| unsafe { microphone.GetMute() }.ok())
        .map(|muted| !muted.as_bool()).collect();
    (!states.is_empty()).then(|| states.contains(&true))
}

#[derive(serde::Deserialize)]
#[serde(rename = "WmiMonitorBrightness", rename_all = "PascalCase")]
struct PanelBrightness { current_brightness: u8 }

#[derive(serde::Deserialize)]
#[serde(rename = "WmiMonitorBrightnessMethods")]
struct PanelControl { #[serde(rename = "__Path")] path: String }

#[derive(serde::Serialize)]
#[serde(rename_all = "PascalCase")]
struct SetPanelBrightness { timeout: u32, brightness: u8 }

/// Only built-in panels are listed here; external monitors are not.
fn brightness() -> Option<u8> {
    WMIConnection::with_namespace_path("ROOT\\WMI").ok()?.query::<PanelBrightness>().ok()?.first().map(|panel| panel.current_brightness)
}

fn apply_brightness(percent: u8) -> Result<(), wmi::WMIError> {
    let connection = WMIConnection::with_namespace_path("ROOT\\WMI")?;
    for panel in connection.query::<PanelControl>()? {
        connection.exec_instance_method::<PanelControl, ()>(&panel.path, "WmiSetBrightness", SetPanelBrightness { timeout: 0, brightness: percent.min(100) })?;
    }
    Ok(())
}

#[tauri::command]
pub async fn get_operations_snapshot() -> Result<OperationsSnapshot, String> {
    run_native(|| {
        let radios = radios().unwrap_or_default();
        let enabled = |name| find_radio(&radios, name).and_then(|radio| radio.State().ok()).map(|state| state == RadioState::On);
        Ok(OperationsSnapshot {
            wifi: enabled(RadioName::Wifi),
            bluetooth: enabled(RadioName::Bluetooth),
            microphone: microphone_enabled(),
            brightness: brightness(),
        })
    }).await
}

#[tauri::command]
pub async fn set_radio_enabled(radio: RadioName, enabled: bool) -> Result<(), String> {
    run_native(move || {
        let radios = radios().map_err(|error| error.to_string())?;
        let device = find_radio(&radios, radio).ok_or("This device is no longer available.")?;
        let state = if enabled { RadioState::On } else { RadioState::Off };
        let access = device.SetStateAsync(state).and_then(|operation| operation.join()).map_err(|error| error.to_string())?;
        if access == RadioAccessStatus::Allowed { Ok(()) } else { Err("Windows did not allow this change.".into()) }
    }).await
}

#[tauri::command]
pub async fn set_microphone_enabled(enabled: bool) -> Result<(), String> {
    run_native(move || {
        for microphone in default_microphones().map_err(|error| error.to_string())? {
            unsafe { microphone.SetMute(!enabled, std::ptr::null()) }.map_err(|error| error.to_string())?;
        }
        Ok(())
    }).await
}

#[tauri::command]
pub async fn set_brightness(percent: u8) -> Result<(), String> {
    run_native(move || apply_brightness(percent).map_err(|error| error.to_string())).await
}

/// Users hold this right, but it is off in a process until asked for.
fn enable_shutdown_privilege() -> windows::core::Result<()> {
    unsafe {
        let mut token = HANDLE::default();
        OpenProcessToken(GetCurrentProcess(), TOKEN_ADJUST_PRIVILEGES, &mut token)?;
        let mut privileges = TOKEN_PRIVILEGES { PrivilegeCount: 1, Privileges: [LUID_AND_ATTRIBUTES { Attributes: SE_PRIVILEGE_ENABLED, ..Default::default() }] };
        let result = LookupPrivilegeValueW(None, w!("SeShutdownPrivilege"), &mut privileges.Privileges[0].Luid)
            .and_then(|()| AdjustTokenPrivileges(token, false, Some(&privileges), 0, None, None));
        let _ = CloseHandle(token);
        result
    }
}

/// Returns after the PC wakes up again.
#[tauri::command]
pub async fn sleep_computer() -> Result<(), String> {
    run_native(|| {
        enable_shutdown_privilege().map_err(|error| error.to_string())?;
        if unsafe { SetSuspendState(false, false, false) } { Ok(()) } else { Err(windows::core::Error::from_thread().to_string()) }
    }).await
}

#[tauri::command]
pub async fn hibernate_computer() -> Result<(), String> {
    run_native(|| {
        let system_root = std::env::var("SystemRoot").map_err(|error| error.to_string())?;
        let output = std::process::Command::new(format!("{system_root}\\System32\\shutdown.exe")).arg("/h")
            .creation_flags(CREATE_NO_WINDOW.0).output().map_err(|error| error.to_string())?;
        if output.status.success() { return Ok(()); }
        let message = String::from_utf8_lossy(&output.stderr).trim().to_string();
        Err(if message.is_empty() { "Windows could not hibernate.".into() } else { message })
    }).await
}
