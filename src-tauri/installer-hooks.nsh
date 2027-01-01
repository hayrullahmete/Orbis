; Versions up to 0.2.0 were installed per user. Remove such a copy, or both would stay installed.
; Its settings are kept.
!macro NSIS_HOOK_PREINSTALL
  ReadRegStr $R8 HKCU "${MANUPRODUCTKEY}" ""
  ReadRegStr $R9 HKCU "${UNINSTKEY}" "UninstallString"
  ${If} $R8 != ""
  ${AndIf} $R9 != ""
    !insertmacro CheckIfAppIsRunning "$R8\${MAINBINARYNAME}.exe" "${PRODUCTNAME}"
    ClearErrors
    ExecWait '$R9 /S _?=$R8' $0
    ${If} ${Errors}
    ${OrIf} $0 <> 0
      MessageBox MB_ICONEXCLAMATION "The previous version of ${PRODUCTNAME} could not be removed. Uninstall it from Windows Settings." /SD IDOK
    ${Else}
      ; Run in place (`_?=`), the uninstaller cannot delete itself.
      Delete "$R8\uninstall.exe"
      RMDir "$R8"
    ${EndIf}
  ${EndIf}
!macroend

; The "Start with Windows" task. Its name must match `task_name` in startup.rs.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    ReadEnvStr $0 USERNAME
    nsExec::Exec '"$SYSDIR\schtasks.exe" /Delete /TN "${PRODUCTNAME} ($0)" /F'
    Pop $0
  ${EndIf}
!macroend
