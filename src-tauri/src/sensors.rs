//! CPU and GPU temperatures in degrees Celsius.

use std::ffi::c_void;
use windows::Wdk::Graphics::Direct3D::{
    D3DKMTCloseAdapter, D3DKMTEnumAdapters2, D3DKMTQueryAdapterInfo, D3DKMT_ADAPTERINFO, D3DKMT_ADAPTER_PERFDATA,
    D3DKMT_CLOSEADAPTER, D3DKMT_ENUMADAPTERS2, D3DKMT_QUERYADAPTERINFO, KMTQAITYPE_ADAPTERPERFDATA, KMTQAITYPE_ADAPTERTYPE,
    KMTQUERYADAPTERINFOTYPE,
};
use wmi::WMIConnection;

/// Set in D3DKMT_ADAPTERTYPE for the integrated GPU of a PC that also has a discrete one.
const HYBRID_INTEGRATED: u32 = 1 << 5;

unsafe fn query_adapter<T: Default>(adapter: u32, kind: KMTQUERYADAPTERINFOTYPE) -> Option<T> {
    let mut data = T::default();
    let mut query = D3DKMT_QUERYADAPTERINFO {
        hAdapter: adapter,
        Type: kind,
        pPrivateDriverData: &mut data as *mut T as *mut c_void,
        PrivateDriverDataSize: std::mem::size_of::<T>() as u32,
    };
    D3DKMTQueryAdapterInfo(&mut query).is_ok().then_some(data)
}

/// The source Task Manager uses. On PCs with two GPUs only the discrete one counts.
pub fn gpu_temperature() -> Option<f32> {
    unsafe {
        let mut list = D3DKMT_ENUMADAPTERS2::default();
        if D3DKMTEnumAdapters2(&mut list).is_err() || list.NumAdapters == 0 { return None; }
        let mut adapters = vec![D3DKMT_ADAPTERINFO::default(); list.NumAdapters as usize];
        list.pAdapters = adapters.as_mut_ptr();
        if D3DKMTEnumAdapters2(&mut list).is_err() { return None; }
        let mut hottest: Option<f32> = None;
        for adapter in adapters.iter().take(list.NumAdapters as usize) {
            let integrated = query_adapter::<u32>(adapter.hAdapter, KMTQAITYPE_ADAPTERTYPE).is_some_and(|flags| flags & HYBRID_INTEGRATED != 0);
            let perf = query_adapter::<D3DKMT_ADAPTER_PERFDATA>(adapter.hAdapter, KMTQAITYPE_ADAPTERPERFDATA);
            let _ = D3DKMTCloseAdapter(&D3DKMT_CLOSEADAPTER { hAdapter: adapter.hAdapter });
            // Reported in tenths of a degree; 0 means the driver has no value.
            let Some(tenths) = perf.map(|perf| perf.Temperature).filter(|tenths| *tenths > 0) else { continue; };
            if !integrated { hottest = Some(hottest.unwrap_or(0.0).max(tenths as f32 / 10.0)); }
        }
        hottest
    }
}

#[derive(serde::Deserialize)]
#[serde(rename = "LENOVO_OTHER_METHOD")]
struct LenovoMethods { #[serde(rename = "__Path")] path: String }

#[derive(serde::Serialize)]
struct LenovoFeature { #[serde(rename = "IDs")] id: u32 }

#[derive(serde::Deserialize)]
struct LenovoValue { value: u32 }

const LENOVO_CPU_TEMPERATURE: u32 = 0x0504_0000;

/// Windows has no general CPU temperature API. Lenovo firmware reports it over WMI, but only to
/// administrators; on other PCs, and without those rights, there is no source.
pub struct CpuSensor { connection: WMIConnection, path: String }

impl CpuSensor {
    /// Needs COM on the calling thread.
    pub fn new() -> Option<Self> {
        let connection = WMIConnection::with_namespace_path("ROOT\\WMI").ok()?;
        let path = connection.query::<LenovoMethods>().ok()?.into_iter().next()?.path;
        let sensor = Self { connection, path };
        sensor.sample().is_some().then_some(sensor)
    }

    pub fn sample(&self) -> Option<f32> {
        let reading: LenovoValue = self.connection
            .exec_instance_method::<LenovoMethods, _>(&self.path, "GetFeatureValue", LenovoFeature { id: LENOVO_CPU_TEMPERATURE }).ok()?;
        (1..=150).contains(&reading.value).then_some(reading.value as f32)
    }
}
