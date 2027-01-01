//! Windows Update and Microsoft Defender status. Read only: nothing is searched online or installed.

use crate::run_native;
use windows::core::BSTR;
use windows::Win32::Foundation::VARIANT_FALSE;
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};
use windows::Win32::System::UpdateAgent::{AutomaticUpdates, IAutomaticUpdates2, ISystemInformation, IUpdateSession, SystemInformation, UpdateSession};
use windows::Win32::System::Variant::{VARIANT, VT_DATE};
use wmi::{WMIConnection, WMIDateTime};

/// Times are Unix milliseconds.
#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct WindowsUpdateStatus {
    restart_required: bool,
    pending: u32,
    optional: u32,
    last_checked: Option<i64>,
    last_installed: Option<i64>,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DefenderStatus {
    enabled: bool,
    out_of_date: bool,
    definitions_updated: Option<i64>,
    definitions_version: String,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateStatus {
    windows_update: Option<WindowsUpdateStatus>,
    defender: Option<DefenderStatus>,
}

/// OLE dates count days from 1899-12-30; Windows Update reports them in UTC.
fn unix_millis(date: VARIANT) -> Option<i64> {
    let days = unsafe { (date.Anonymous.Anonymous.vt == VT_DATE).then(|| date.Anonymous.Anonymous.Anonymous.date)? };
    (days > 25_569.0).then(|| ((days - 25_569.0) * 86_400_000.0).round() as i64)
}

fn windows_update() -> windows::core::Result<WindowsUpdateStatus> {
    unsafe {
        let automatic: IAutomaticUpdates2 = CoCreateInstance(&AutomaticUpdates, None, CLSCTX_ALL)?;
        let results = automatic.Results()?;
        let system: ISystemInformation = CoCreateInstance(&SystemInformation, None, CLSCTX_ALL)?;
        let session: IUpdateSession = CoCreateInstance(&UpdateSession, None, CLSCTX_ALL)?;
        let searcher = session.CreateUpdateSearcher()?;
        // Uses what Windows found in its last check instead of contacting the update servers.
        searcher.SetOnline(VARIANT_FALSE)?;
        let updates = searcher.Search(&BSTR::from("IsInstalled=0 and IsHidden=0"))?.Updates()?;
        let (mut pending, mut optional) = (0, 0);
        for index in 0..updates.Count()? {
            // Windows installs the preselected ones itself; the rest are under Optional updates.
            if updates.get_Item(index)?.AutoSelectOnWebSites()?.as_bool() { pending += 1 } else { optional += 1 }
        }
        Ok(WindowsUpdateStatus {
            restart_required: system.RebootRequired()?.as_bool(),
            pending, optional,
            last_checked: results.LastSearchSuccessDate().ok().and_then(unix_millis),
            last_installed: results.LastInstallationSuccessDate().ok().and_then(unix_millis),
        })
    }
}

#[derive(serde::Deserialize)]
#[serde(rename = "MSFT_MpComputerStatus", rename_all = "PascalCase")]
struct MpComputerStatus {
    antivirus_enabled: bool,
    real_time_protection_enabled: bool,
    defender_signatures_out_of_date: bool,
    antivirus_signature_last_updated: Option<WMIDateTime>,
    antivirus_signature_version: String,
}

fn defender() -> Result<DefenderStatus, wmi::WMIError> {
    let status: MpComputerStatus = WMIConnection::with_namespace_path("ROOT\\Microsoft\\Windows\\Defender")?.get()?;
    Ok(DefenderStatus {
        enabled: status.antivirus_enabled && status.real_time_protection_enabled,
        out_of_date: status.defender_signatures_out_of_date,
        definitions_updated: status.antivirus_signature_last_updated.map(|date| date.0.timestamp_millis()),
        definitions_version: status.antivirus_signature_version,
    })
}

/// Takes a second or two because of the update search.
#[tauri::command]
pub async fn get_update_status() -> Result<UpdateStatus, String> {
    run_native(|| Ok(UpdateStatus {
        windows_update: windows_update().inspect_err(|error| eprintln!("Could not read the Windows Update status: {error}")).ok(),
        defender: defender().inspect_err(|error| eprintln!("Could not read the Defender status: {error}")).ok(),
    })).await
}
