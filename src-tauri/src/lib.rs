use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};
use std::thread;
use std::time::{Duration, Instant};
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem};
use tauri::tray::TrayIconBuilder;
use tauri::{Emitter, Manager, State, WebviewWindow};
use tauri_plugin_store::StoreExt;
use tauri_plugin_window_state::StateFlags;
use sysinfo::{Networks, System};

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct SystemMetrics {
    cpu_percent: Option<f32>,
    gpu_percent: Option<f32>,
    memory_percent: Option<f32>,
    download_bytes_per_second: Option<u64>,
    upload_bytes_per_second: Option<u64>,
    battery_percent: Option<u8>,
    battery_charging: Option<bool>,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct BluetoothDeviceInfo {
    name: String,
    battery_percent: Option<u8>,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct BluetoothSnapshot {
    available: bool,
    devices: Vec<BluetoothDeviceInfo>,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct AudioOutputDevice {
    id: String,
    name: String,
}

#[derive(Clone, serde::Serialize)]
#[serde(rename_all = "camelCase")]
struct AudioSnapshot {
    available: bool,
    outputs: Vec<AudioOutputDevice>,
    device_id: Option<String>,
    volume_percent: u8,
    muted: bool,
}

#[cfg(windows)]
struct ComApartment { uninitialize_on_drop: bool }

#[cfg(windows)]
impl ComApartment {
    fn initialize() -> Result<Self, String> {
        use windows::Win32::Foundation::RPC_E_CHANGED_MODE;
        use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};
        unsafe {
            let result = CoInitializeEx(None, COINIT_MULTITHREADED);
            if result.0 >= 0 {
                Ok(Self { uninitialize_on_drop: true })
            } else if result == RPC_E_CHANGED_MODE {
                Ok(Self { uninitialize_on_drop: false })
            } else {
                Err(format!("Audio service unavailable: 0x{:08X}", result.0 as u32))
            }
        }
    }
}

#[cfg(windows)]
impl Drop for ComApartment {
    fn drop(&mut self) {
        if self.uninitialize_on_drop {
            unsafe { windows::Win32::System::Com::CoUninitialize(); }
        }
    }
}

#[cfg(windows)]
fn audio_snapshot() -> Result<AudioSnapshot, String> {
    use windows::Win32::Devices::FunctionDiscovery::PKEY_Device_FriendlyName;
    use windows::Win32::Media::Audio::{eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator, DEVICE_STATE_ACTIVE};
    use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
    use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL, STGM_READ};

    let _com_apartment = ComApartment::initialize()?;
    unsafe {
        (|| {
            let enumerator: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(|e| e.to_string())?;
            let collection = enumerator.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE).map_err(|e| e.to_string())?;
            let default_device = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia).map_err(|e| e.to_string())?;
            let current_id = default_device.GetId().map_err(|e| e.to_string())?.to_string().map_err(|e| e.to_string())?;
            let mut outputs = Vec::new();
            for index in 0..collection.GetCount().map_err(|e| e.to_string())? {
                let device = collection.Item(index).map_err(|e| e.to_string())?;
                let id = device.GetId().map_err(|e| e.to_string())?.to_string().map_err(|e| e.to_string())?;
                let properties = device.OpenPropertyStore(STGM_READ).map_err(|e| e.to_string())?;
                let value = properties.GetValue(&PKEY_Device_FriendlyName).map_err(|e| e.to_string())?;
                let name = value.Anonymous.Anonymous.Anonymous.pwszVal.display().to_string();
                outputs.push(AudioOutputDevice { id, name });
            }
            let endpoint: IAudioEndpointVolume = default_device.Activate(CLSCTX_ALL, None).map_err(|e| e.to_string())?;
            let volume = (endpoint.GetMasterVolumeLevelScalar().map_err(|e| e.to_string())? * 100.0).round().clamp(0.0, 100.0) as u8;
            let muted = endpoint.GetMute().map_err(|e| e.to_string())?.as_bool();
            Ok(AudioSnapshot { available: true, outputs, device_id: Some(current_id), volume_percent: volume, muted })
        })()
    }
}

#[cfg(not(windows))]
fn audio_snapshot() -> Result<AudioSnapshot, String> { Err("Audio controls are available on Windows only.".into()) }

#[tauri::command]
fn get_audio_snapshot() -> Result<AudioSnapshot, String> { audio_snapshot() }

#[tauri::command]
fn set_audio_volume(volume_percent: u8) -> Result<AudioSnapshot, String> {
    #[cfg(windows)] {
        use windows::Win32::Media::Audio::{eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
        use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
        use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};
        let _com_apartment = ComApartment::initialize()?;
        unsafe {
            (|| -> Result<(), String> {
                let enumerator: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(|e| e.to_string())?;
                let device = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia).map_err(|e| e.to_string())?;
                let endpoint: IAudioEndpointVolume = device.Activate(CLSCTX_ALL, None).map_err(|e| e.to_string())?;
                endpoint.SetMasterVolumeLevelScalar((volume_percent.min(100) as f32) / 100.0, std::ptr::null()).map_err(|e| e.to_string())?;
                Ok(())
            })()?;
        }
    }
    audio_snapshot()
}

#[tauri::command]
fn set_audio_muted(muted: bool) -> Result<AudioSnapshot, String> {
    #[cfg(windows)] {
        use windows::Win32::Media::Audio::{eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator};
        use windows::Win32::Media::Audio::Endpoints::IAudioEndpointVolume;
        use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_ALL};
        let _com_apartment = ComApartment::initialize()?;
        unsafe {
            (|| -> Result<(), String> {
                let enumerator: IMMDeviceEnumerator = CoCreateInstance(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(|e| e.to_string())?;
                let device = enumerator.GetDefaultAudioEndpoint(eRender, eMultimedia).map_err(|e| e.to_string())?;
                let endpoint: IAudioEndpointVolume = device.Activate(CLSCTX_ALL, None).map_err(|e| e.to_string())?;
                endpoint.SetMute(muted, std::ptr::null()).map_err(|e| e.to_string())
            })()?;
        }
    }
    audio_snapshot()
}

#[tauri::command]
fn set_default_audio_output(device_id: String) -> Result<AudioSnapshot, String> {
    #[cfg(windows)] {
        use windows::core::{GUID, HRESULT};
        use windows::Win32::Media::Audio::{eCommunications, eConsole, eMultimedia, eRender, IMMDeviceEnumerator, MMDeviceEnumerator, DEVICE_STATE_ACTIVE};
        use windows::Win32::System::Com::{CoCreateInstance as CoCreateInstanceWindows, CLSCTX_ALL};
        #[link(name = "ole32")]
        unsafe extern "system" {
            #[link_name = "CoCreateInstance"]
            fn CoCreateInstanceRaw(clsid: *const GUID, outer: *mut std::ffi::c_void, context: u32, iid: *const GUID, object: *mut *mut std::ffi::c_void) -> HRESULT;
        }
        let _com_apartment = ComApartment::initialize()?;
        unsafe {
            (|| -> Result<(), String> {
                let enumerator: IMMDeviceEnumerator = CoCreateInstanceWindows(&MMDeviceEnumerator, None, CLSCTX_ALL).map_err(|e| e.to_string())?;
                let devices = enumerator.EnumAudioEndpoints(eRender, DEVICE_STATE_ACTIVE).map_err(|e| e.to_string())?;
                let mut found = false;
                for index in 0..devices.GetCount().map_err(|e| e.to_string())? {
                    let candidate = devices.Item(index).map_err(|e| e.to_string())?.GetId().map_err(|e| e.to_string())?.to_string().map_err(|e| e.to_string())?;
                    if candidate == device_id { found = true; break; }
                }
                if !found { return Err("That audio output is no longer available.".to_string()); }
                let wide: Vec<u16> = device_id.encode_utf16().chain(std::iter::once(0)).collect();
                let clsid = GUID::from_u128(0x870af99c_171d_4f9e_af0d_e63df40c2bc9);
                let iid = GUID::from_u128(0xf8679f50_850a_41cf_9c72_430f290290c8);
                let mut policy: *mut std::ffi::c_void = std::ptr::null_mut();
                CoCreateInstanceRaw(&clsid, std::ptr::null_mut(), CLSCTX_ALL.0 as u32, &iid, &mut policy).ok().map_err(|e| e.to_string())?;
                let vtable = *(policy as *mut *mut *mut std::ffi::c_void);
                // Windows has no documented default-output setter; keep IPolicyConfig's COM call isolated here.
                let set_default: unsafe extern "system" fn(*mut std::ffi::c_void, *const u16, i32) -> HRESULT = std::mem::transmute(*vtable.add(13));
                let result = [eConsole, eMultimedia, eCommunications].into_iter().try_for_each(|role| set_default(policy, wide.as_ptr(), role.0).ok().map_err(|e| e.to_string()));
                let release: unsafe extern "system" fn(*mut std::ffi::c_void) -> u32 = std::mem::transmute(*vtable.add(2));
                release(policy);
                result
            })()?;
        }
    }
    audio_snapshot()
}

#[cfg(windows)]
struct GpuCounter {
    query: windows::Win32::System::Performance::PDH_HQUERY,
    counter: windows::Win32::System::Performance::PDH_HCOUNTER,
}

#[cfg(windows)]
impl GpuCounter {
    fn new() -> Option<Self> {
        use windows::core::PCWSTR;
        use windows::Win32::System::Performance::{PdhAddEnglishCounterW, PdhOpenQueryW, PDH_HCOUNTER, PDH_HQUERY};
        unsafe {
            let mut query = PDH_HQUERY::default();
            if PdhOpenQueryW(PCWSTR::null(), 0, &mut query) != 0 { return None; }
            let path: Vec<u16> = "\\GPU Engine(*)\\Utilization Percentage\0".encode_utf16().collect();
            let mut counter = PDH_HCOUNTER::default();
            if PdhAddEnglishCounterW(query, PCWSTR(path.as_ptr()), 0, &mut counter) != 0 {
                let _ = windows::Win32::System::Performance::PdhCloseQuery(query);
                return None;
            }
            Some(Self { query, counter })
        }
    }

    fn sample(&self) -> Option<f32> {
        use windows::Win32::System::Performance::{PdhCollectQueryData, PdhGetFormattedCounterArrayW, PDH_FMT_COUNTERVALUE_ITEM_W, PDH_FMT_DOUBLE};
        unsafe {
            if PdhCollectQueryData(self.query) != 0 { return None; }
            let mut buffer_size = 0u32;
            let mut item_count = 0u32;
            let first = PdhGetFormattedCounterArrayW(self.counter, PDH_FMT_DOUBLE, &mut buffer_size, &mut item_count, None);
            if first == 0 || buffer_size == 0 { return None; }
            let capacity = (buffer_size as usize).div_ceil(std::mem::size_of::<PDH_FMT_COUNTERVALUE_ITEM_W>());
            let mut items = vec![PDH_FMT_COUNTERVALUE_ITEM_W::default(); capacity];
            let status = PdhGetFormattedCounterArrayW(self.counter, PDH_FMT_DOUBLE, &mut buffer_size, &mut item_count, Some(items.as_mut_ptr()));
            if status != 0 { return None; }
            let mut engine_usage = std::collections::HashMap::<String, f32>::new();
            for item in items.iter().take(item_count as usize).filter(|item| item.FmtValue.CStatus == 0) {
                let value = item.FmtValue.Anonymous.doubleValue as f32;
                if !value.is_finite() || value < 0.0 || item.szName.0.is_null() { continue; }
                let name_length = (0..4096usize).take_while(|index| *item.szName.0.add(*index) != 0).count();
                if name_length == 4096 { continue; }
                let name = String::from_utf16_lossy(std::slice::from_raw_parts(item.szName.0, name_length));
                let Some(luid_start) = name.find("luid_") else { continue; };
                let Some(engine_start) = name[luid_start..].find("_eng_").map(|index| luid_start + index) else { continue; };
                let Some(type_start) = name.find("_engtype_").map(|index| index + "_engtype_".len()) else { continue; };
                let type_end = name[type_start..].find("_pid_").map(|index| type_start + index).unwrap_or(name.len());
                let key = format!("{}:{}", &name[luid_start..engine_start], &name[type_start..type_end]);
                *engine_usage.entry(key).or_default() += value;
            }
            engine_usage.into_values().reduce(f32::max).map(|value| value.clamp(0.0, 100.0))
        }
    }
}

#[cfg(windows)]
impl Drop for GpuCounter {
    fn drop(&mut self) {
        unsafe { let _ = windows::Win32::System::Performance::PdhCloseQuery(self.query); }
    }
}

#[cfg(windows)]
fn battery_sample() -> (Option<u8>, Option<bool>) {
    use windows::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};
    let mut status = SYSTEM_POWER_STATUS::default();
    if unsafe { GetSystemPowerStatus(&mut status) }.is_err() || status.BatteryFlag == 128 || status.BatteryLifePercent == 255 {
        return (None, None);
    }
    (Some(status.BatteryLifePercent.min(100)), Some(status.BatteryFlag & 8 != 0))
}

#[cfg(not(windows))]
fn battery_sample() -> (Option<u8>, Option<bool>) { (None, None) }

#[cfg(windows)]
fn bluetooth_battery(device_id: &windows::core::HSTRING) -> Option<u8> {
    use std::future::IntoFuture;
    use windows::Devices::Bluetooth::GenericAttributeProfile::{
        GattCharacteristicUuids, GattCommunicationStatus, GattServiceUuids,
    };
    use windows::Devices::Bluetooth::{BluetoothCacheMode, BluetoothLEDevice};
    use windows::Storage::Streams::DataReader;

    let device_operation = BluetoothLEDevice::FromIdAsync(device_id).ok()?;
    let device = tauri::async_runtime::block_on(device_operation.into_future()).ok()?;
    let service_uuid = GattServiceUuids::Battery().ok()?;
    let services_operation = device.GetGattServicesForUuidWithCacheModeAsync(service_uuid, BluetoothCacheMode::Uncached).ok()?;
    let services = tauri::async_runtime::block_on(services_operation.into_future()).ok()?;
    if services.Status().ok()? != GattCommunicationStatus::Success {
        let _ = device.Close();
        return None;
    }

    let characteristic_uuid = GattCharacteristicUuids::BatteryLevel().ok()?;
    for index in 0..services.Services().ok()?.Size().ok()? {
        let service = services.Services().ok()?.GetAt(index).ok()?;
        let characteristics_operation = service.GetCharacteristicsForUuidWithCacheModeAsync(characteristic_uuid, BluetoothCacheMode::Uncached).ok()?;
        let characteristics = tauri::async_runtime::block_on(characteristics_operation.into_future()).ok()?;
        if characteristics.Status().ok()? != GattCommunicationStatus::Success { continue; }
        let values = characteristics.Characteristics().ok()?;
        for value_index in 0..values.Size().ok()? {
            let characteristic = values.GetAt(value_index).ok()?;
            let read_operation = characteristic.ReadValueWithCacheModeAsync(BluetoothCacheMode::Uncached).ok()?;
            let result = tauri::async_runtime::block_on(read_operation.into_future()).ok()?;
            if result.Status().ok()? != GattCommunicationStatus::Success { continue; }
            let reader = DataReader::FromBuffer(&result.Value().ok()?).ok()?;
            let level = reader.ReadByte().ok()?;
            if level <= 100 {
                let _ = service.Close();
                let _ = device.Close();
                return Some(level);
            }
        }
        let _ = service.Close();
    }
    let _ = device.Close();
    None
}

#[cfg(windows)]
fn scan_connected_bluetooth() -> Result<Vec<BluetoothDeviceInfo>, ()> {
    use std::future::IntoFuture;
    use std::collections::HashSet;
    use windows::Devices::Bluetooth::{BluetoothConnectionStatus, BluetoothDevice, BluetoothLEDevice};
    use windows::Devices::Enumeration::DeviceInformation;
    use windows::Foundation::IPropertyValue;
    use windows::core::{HSTRING, Interface};

    let mut selectors = Vec::new();
    if let Ok(selector) = BluetoothDevice::GetDeviceSelectorFromConnectionStatus(BluetoothConnectionStatus::Connected) {
        selectors.push(selector);
    }
    if let Ok(selector) = BluetoothLEDevice::GetDeviceSelectorFromConnectionStatus(BluetoothConnectionStatus::Connected) {
        selectors.push(selector);
    }
    if selectors.is_empty() { return Err(()); }

    let requested_properties = windows_collections::IVectorView::<HSTRING>::from(vec![HSTRING::from("System.Devices.BatteryLife")]);
    let mut result = Vec::new();
    let mut seen_ids = HashSet::new();
    for selector in selectors {
        let enumeration = DeviceInformation::FindAllAsyncAqsFilterAndAdditionalProperties(&selector, &requested_properties).map_err(|_| ())?;
        let devices = tauri::async_runtime::block_on(enumeration.into_future()).map_err(|_| ())?;
        for index in 0..devices.Size().map_err(|_| ())? {
            let Ok(info) = devices.GetAt(index) else { continue; };
            let Ok(raw_name) = info.Name() else { continue; };
            let name = raw_name.to_string_lossy();
            let Ok(device_id) = info.Id() else { continue; };
            if name.trim().is_empty() || !seen_ids.insert(device_id.to_string_lossy()) { continue; }

            let property_key = HSTRING::from("System.Devices.BatteryLife");
            let battery_percent = info.Properties().ok()
                .and_then(|properties| properties.Lookup(&property_key).ok())
                .and_then(|value| value.cast::<IPropertyValue>().ok())
                .and_then(|value| value.GetUInt8().ok())
                .filter(|value| *value <= 100)
                .or_else(|| bluetooth_battery(&device_id));
            result.push(BluetoothDeviceInfo { name, battery_percent });
        }
    }
    result.sort_by(|left, right| left.name.to_lowercase().cmp(&right.name.to_lowercase()));
    Ok(result)
}

#[cfg(not(windows))]
fn scan_connected_bluetooth() -> Result<Vec<BluetoothDeviceInfo>, ()> { Err(()) }

fn start_bluetooth_monitor(app: tauri::AppHandle, subscribers: Arc<AtomicUsize>) {
    thread::spawn(move || {
        #[cfg(windows)]
        use windows::Win32::System::Com::{CoInitializeEx, COINIT_MULTITHREADED};
        let initialized = unsafe { CoInitializeEx(None, COINIT_MULTITHREADED) }.is_ok();
        #[cfg(not(windows))]
        let initialized = false;

        loop {
            if subscribers.load(Ordering::SeqCst) == 0 {
                thread::sleep(Duration::from_secs(1));
                continue;
            }
            let snapshot = if initialized {
                match scan_connected_bluetooth() {
                    Ok(devices) => BluetoothSnapshot { available: true, devices },
                    Err(()) => BluetoothSnapshot { available: false, devices: Vec::new() },
                }
            } else {
                BluetoothSnapshot { available: false, devices: Vec::new() }
            };
            if let Err(error) = app.emit("orbis://bluetooth-devices", snapshot) {
                eprintln!("Could not publish Bluetooth device information: {error}");
            }
            for _ in 0..15 {
                if subscribers.load(Ordering::SeqCst) == 0 { break; }
                thread::sleep(Duration::from_secs(1));
            }
        }
    });
}

fn start_system_metrics(app: tauri::AppHandle) {
    thread::spawn(move || {
        let mut system = System::new();
        let mut networks = Networks::new_with_refreshed_list();
        let gpu = {
            #[cfg(windows)] { GpuCounter::new() }
            #[cfg(not(windows))] { None::<()> }
        };
        system.refresh_cpu();
        let _ = app.emit("orbis://system-metrics", SystemMetrics {
            cpu_percent: None, gpu_percent: None, memory_percent: None,
            download_bytes_per_second: None, upload_bytes_per_second: None,
            battery_percent: None, battery_charging: None,
        });
        let mut last_sample = Instant::now();
        loop {
            thread::sleep(Duration::from_secs(1));
            let elapsed_seconds = last_sample.elapsed().as_secs_f64();
            last_sample = Instant::now();
            system.refresh_cpu();
            system.refresh_memory();
            networks.refresh();
            let download = networks.iter().map(|(_, data)| data.received()).sum();
            let upload = networks.iter().map(|(_, data)| data.transmitted()).sum();
            let rate = |bytes: u64| (elapsed_seconds > 0.0).then(|| (bytes as f64 / elapsed_seconds).round() as u64);
            let total_memory = system.total_memory();
            let memory_percent = (total_memory > 0).then(|| system.used_memory() as f32 * 100.0 / total_memory as f32);
            #[cfg(windows)] let gpu_percent = gpu.as_ref().and_then(GpuCounter::sample);
            #[cfg(not(windows))] let gpu_percent = None;
            let (battery_percent, battery_charging) = battery_sample();
            let metrics = SystemMetrics {
                cpu_percent: Some(system.global_cpu_info().cpu_usage().clamp(0.0, 100.0)),
                gpu_percent, memory_percent,
                download_bytes_per_second: rate(download), upload_bytes_per_second: rate(upload),
                battery_percent, battery_charging,
            };
            if let Err(error) = app.emit("orbis://system-metrics", metrics) {
                eprintln!("Could not publish system metrics: {error}");
            }
        }
    });
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, serde::Deserialize, serde::Serialize)]
#[serde(rename_all = "lowercase")]
enum WindowLayer {
    #[default]
    Normal,
    Top,
    Bottom,
}

struct LayerState(Mutex<WindowLayer>);
struct BluetoothMonitorState(Arc<AtomicUsize>);

#[tauri::command]
fn subscribe_bluetooth_monitor(state: State<'_, BluetoothMonitorState>) {
    state.0.fetch_add(1, Ordering::SeqCst);
}

#[tauri::command]
fn unsubscribe_bluetooth_monitor(state: State<'_, BluetoothMonitorState>) {
    let mut count = state.0.load(Ordering::SeqCst);
    while count > 0 {
        match state.0.compare_exchange_weak(count, count - 1, Ordering::SeqCst, Ordering::SeqCst) {
            Ok(_) => break,
            Err(current) => count = current,
        }
    }
}

fn apply_layer(window: &WebviewWindow, layer: WindowLayer) -> Result<(), String> {
    // Clear both flags first so the two native stacking modes can never overlap.
    window.set_always_on_top(false).map_err(|error| error.to_string())?;
    window.set_always_on_bottom(false).map_err(|error| error.to_string())?;
    match layer {
        WindowLayer::Normal => Ok(()),
        WindowLayer::Top => window.set_always_on_top(true).map_err(|error| error.to_string()),
        WindowLayer::Bottom => window.set_always_on_bottom(true).map_err(|error| error.to_string()),
    }
}

#[tauri::command]
fn set_window_layer(app: tauri::AppHandle, window: WebviewWindow, state: State<'_, LayerState>, mode: WindowLayer) -> Result<(), String> {
    let mut active = state.0.lock().map_err(|error| error.to_string())?;
    let previous = *active;
    if let Err(error) = apply_layer(&window, mode) {
        if apply_layer(&window, previous).is_err() {
            let _ = apply_layer(&window, WindowLayer::Normal);
            *active = WindowLayer::Normal;
            let _ = app.emit("orbis://layer-changed", "normal");
        }
        return Err(error);
    }
    *active = mode;
    Ok(())
}

fn focus_dashboard(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        let _ = window.set_focus();
    }
}

fn select_tray_layer(app: &tauri::AppHandle, layer: WindowLayer) {
    let Some(window) = app.get_webview_window("main") else { return };
    let state = app.try_state::<LayerState>();
    let previous = state.as_ref().and_then(|state| state.0.lock().ok().map(|active| *active)).unwrap_or_default();
    if let Err(error) = apply_layer(&window, layer) {
        if apply_layer(&window, previous).is_err() {
            let _ = apply_layer(&window, WindowLayer::Normal);
            if let Some(state) = state.as_ref() {
                if let Ok(mut active) = state.0.lock() { *active = WindowLayer::Normal; }
            }
            let _ = app.emit("orbis://layer-changed", "normal");
        }
        eprintln!("Could not update the window layer from tray: {error}");
        return;
    }
    if let Some(state) = state {
        if let Ok(mut active) = state.0.lock() {
            *active = layer;
        }
    }
    let _ = app.emit("orbis://layer-changed", layer_name(layer));
}

fn layer_name(layer: WindowLayer) -> &'static str {
    match layer {
        WindowLayer::Normal => "normal",
        WindowLayer::Top => "top",
        WindowLayer::Bottom => "bottom",
    }
}

fn build_tray(app: &tauri::App) -> tauri::Result<()> {
    let show = MenuItem::with_id(app, "show-dashboard", "Show Dashboard", true, None::<&str>)?;
    let hide = MenuItem::with_id(app, "hide-dashboard", "Hide Dashboard", true, None::<&str>)?;
    let settings = MenuItem::with_id(app, "open-settings", "Settings", true, None::<&str>)?;
    let top = MenuItem::with_id(app, "layer-top", "Always on Top", true, None::<&str>)?;
    let bottom = MenuItem::with_id(app, "layer-bottom", "Always on Bottom", true, None::<&str>)?;
    let normal = MenuItem::with_id(app, "layer-normal", "Normal Window", true, None::<&str>)?;
    let exit = MenuItem::with_id(app, "exit", "Exit Orbis", true, None::<&str>)?;
    let separator_a = PredefinedMenuItem::separator(app)?;
    let separator_b = PredefinedMenuItem::separator(app)?;
    let menu = Menu::with_items(app, &[&show, &hide, &settings, &separator_a, &top, &bottom, &normal, &separator_b, &exit])?;
    let icon = app.default_window_icon().expect("Orbis application icon is configured").clone();

    TrayIconBuilder::new()
        .tooltip("Orbis")
        .icon(icon)
        .menu(&menu)
        .on_menu_event(|app, event| match event.id().as_ref() {
            "show-dashboard" => focus_dashboard(app),
            "hide-dashboard" => { if let Some(window) = app.get_webview_window("main") { let _ = window.hide(); } },
            "open-settings" => { focus_dashboard(app); let _ = app.emit("orbis://open-settings", ()); },
            "layer-top" => select_tray_layer(app, WindowLayer::Top),
            "layer-bottom" => select_tray_layer(app, WindowLayer::Bottom),
            "layer-normal" => select_tray_layer(app, WindowLayer::Normal),
            "exit" => app.exit(0),
            _ => (),
        })
        .build(app)?;
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_store::Builder::default().build())
        .plugin(tauri_plugin_window_state::Builder::default().with_state_flags(StateFlags::SIZE | StateFlags::POSITION).build())
        .plugin(tauri_plugin_autostart::init(tauri_plugin_autostart::MacosLauncher::LaunchAgent, None))
        .manage(LayerState(Mutex::new(WindowLayer::Normal)))
        .manage(BluetoothMonitorState(Arc::new(AtomicUsize::new(0))))
        .invoke_handler(tauri::generate_handler![set_window_layer, subscribe_bluetooth_monitor, unsubscribe_bluetooth_monitor, get_audio_snapshot, set_audio_volume, set_audio_muted, set_default_audio_output])
        .setup(|app| {
            build_tray(app)?;
            start_system_metrics(app.handle().clone());
            let bluetooth_subscribers = app.state::<BluetoothMonitorState>().0.clone();
            start_bluetooth_monitor(app.handle().clone(), bluetooth_subscribers);
            let window = app.get_webview_window("main").expect("main Orbis window is configured");
            let store = app.store("settings.json")?;
            if let Some(settings) = store.get("settings") {
                if let Some(layer) = settings.get("windowLayer").and_then(serde_json::Value::as_str) {
                    let selected = match layer { "top" => WindowLayer::Top, "bottom" => WindowLayer::Bottom, _ => WindowLayer::Normal };
                    if apply_layer(&window, selected).is_ok() {
                        if let Some(state) = app.try_state::<LayerState>() { if let Ok(mut active) = state.0.lock() { *active = selected; } }
                    }
                }
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                api.prevent_close();
                let _ = window.hide();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Orbis");
}
