//! Local address and Wi-Fi details. Nothing here sends network traffic.

use crate::run_native;
use std::net::UdpSocket;
use windows::core::GUID;
use windows::Networking::Connectivity::NetworkInformation;
use windows::Win32::Foundation::HANDLE;
use windows::Win32::NetworkManagement::WiFi::{wlan_intf_opcode_rssi, WlanCloseHandle, WlanFreeMemory, WlanOpenHandle, WlanQueryInterface};

#[derive(Clone, Default, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NetworkInfo {
    ip_address: Option<String>,
    ssid: Option<String>,
    signal_percent: Option<u8>,
    signal_dbm: Option<i32>,
}

/// The address used for outgoing connections. Connecting a UDP socket only looks up the route;
/// 192.0.2.1 is reserved for documentation and never contacted.
fn local_address() -> Option<String> {
    let socket = UdpSocket::bind("0.0.0.0:0").ok()?;
    socket.connect("192.0.2.1:9").ok()?;
    socket.local_addr().ok().map(|address| address.ip()).filter(|ip| !ip.is_unspecified()).map(|ip| ip.to_string())
}

/// The connected network and its adapter. The older wlanapi calls for this need location access
/// and would show Orbis as using the location; this one does not.
fn connected_wifi() -> Option<(String, GUID)> {
    let profiles = NetworkInformation::GetConnectionProfiles().ok()?;
    (0..profiles.Size().ok()?).filter_map(|index| profiles.GetAt(index).ok())
        .filter(|profile| profile.IsWlanConnectionProfile().unwrap_or(false))
        .find_map(|profile| {
            let ssid = profile.WlanConnectionProfileDetails().ok()?.GetConnectedSsid().ok()?.to_string_lossy();
            let adapter = profile.NetworkAdapter().ok()?.NetworkAdapterId().ok()?;
            (!ssid.is_empty()).then_some((ssid, adapter))
        })
}

fn signal_dbm(adapter: &GUID) -> Option<i32> {
    unsafe {
        let (mut version, mut client) = (0u32, HANDLE::default());
        if WlanOpenHandle(2, None, &mut version, &mut client) != 0 { return None; }
        let (mut size, mut data) = (0u32, std::ptr::null_mut());
        let status = WlanQueryInterface(client, adapter, wlan_intf_opcode_rssi, None, &mut size, &mut data, None);
        let dbm = (status == 0 && !data.is_null() && size as usize >= std::mem::size_of::<i32>()).then(|| *(data as *const i32));
        if !data.is_null() { WlanFreeMemory(data); }
        WlanCloseHandle(client, None);
        dbm
    }
}

#[tauri::command]
pub async fn get_network_info() -> Result<NetworkInfo, String> {
    run_native(|| {
        let mut info = NetworkInfo { ip_address: local_address(), ..Default::default() };
        if let Some((ssid, adapter)) = connected_wifi() {
            info.ssid = Some(ssid);
            info.signal_dbm = signal_dbm(&adapter);
            // Windows' own scale: -100 dBm is 0%, -50 dBm is 100%.
            info.signal_percent = info.signal_dbm.map(|dbm| ((dbm + 100) * 2).clamp(0, 100) as u8);
        }
        Ok(info)
    }).await
}
