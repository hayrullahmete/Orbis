//! "Start with Windows". Orbis needs administrator rights, and Windows can block such programs in the
//! Run registry key, so a scheduled task starts it instead, without a UAC prompt at sign-in.

use crate::run_native;
use windows::core::{Interface, BSTR};
use windows::Win32::Foundation::{ERROR_FILE_NOT_FOUND, VARIANT_FALSE};
use windows::Win32::System::Com::{CoCreateInstance, CLSCTX_INPROC_SERVER};
use windows::Win32::System::TaskScheduler::{
    IExecAction, ILogonTrigger, ITaskService, TaskScheduler, TASK_ACTION_EXEC, TASK_CREATE_OR_UPDATE,
    TASK_LOGON_INTERACTIVE_TOKEN, TASK_RUNLEVEL_HIGHEST, TASK_TRIGGER_LOGON,
};
use windows::Win32::System::Variant::VARIANT;

/// Per user, because task names are shared by all users. `installer-hooks.nsh` deletes the task by this name.
fn task_name(product: &str, user: &str) -> BSTR {
    format!("{product} ({user})").into()
}

fn register(service: &ITaskService, name: &BSTR, account: &BSTR, executable: &BSTR) -> windows::core::Result<()> {
    unsafe {
        let task = service.NewTask(0)?;
        task.Principal()?.SetRunLevel(TASK_RUNLEVEL_HIGHEST)?;

        // The defaults would skip the start on battery, end Orbis after three days and lower its priority.
        let settings = task.Settings()?;
        settings.SetDisallowStartIfOnBatteries(VARIANT_FALSE)?;
        settings.SetStopIfGoingOnBatteries(VARIANT_FALSE)?;
        settings.SetExecutionTimeLimit(&"PT0S".into())?;
        settings.SetPriority(4)?;

        let trigger: ILogonTrigger = task.Triggers()?.Create(TASK_TRIGGER_LOGON)?.cast()?;
        trigger.SetUserId(account)?;
        // Gives the taskbar time to appear.
        trigger.SetDelay(&"PT3S".into())?;

        let action: IExecAction = task.Actions()?.Create(TASK_ACTION_EXEC)?.cast()?;
        action.SetPath(executable)?;

        let none = VARIANT::default();
        service.GetFolder(&"\\".into())?.RegisterTaskDefinition(
            name, &task, TASK_CREATE_OR_UPDATE.0, &none, &none, TASK_LOGON_INTERACTIVE_TOKEN, &none,
        )?;
        Ok(())
    }
}

fn unregister(service: &ITaskService, name: &BSTR) -> windows::core::Result<()> {
    match unsafe { service.GetFolder(&"\\".into())?.DeleteTask(name, 0) } {
        Err(error) if error.code() == ERROR_FILE_NOT_FOUND.to_hresult() => Ok(()),
        result => result,
    }
}

#[tauri::command]
pub async fn set_start_with_windows(app: tauri::AppHandle, enabled: bool) -> Result<(), String> {
    // A dev run shares its settings with the installed app and must leave that app's task alone.
    if tauri::is_dev() { return Ok(()); }
    let product = app.package_info().name.clone();
    run_native(move || {
        let variable = |name: &str| std::env::var(name).map_err(|error| format!("{name}: {error}"));
        let user = variable("USERNAME")?;
        let name = task_name(&product, &user);
        let none = VARIANT::default();
        let service: ITaskService = unsafe { CoCreateInstance(&TaskScheduler, None, CLSCTX_INPROC_SERVER) }.map_err(|e| e.to_string())?;
        unsafe { service.Connect(&none, &none, &none, &none) }.map_err(|e| e.to_string())?;
        if enabled {
            let account = format!("{}\\{user}", variable("USERDOMAIN")?);
            let executable = std::env::current_exe().map_err(|e| e.to_string())?;
            register(&service, &name, &account.into(), &executable.to_string_lossy().as_ref().into())
        } else {
            unregister(&service, &name)
        }.map_err(|e| e.to_string())
    }).await
}
