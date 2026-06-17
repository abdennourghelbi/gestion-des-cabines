Set WshShell = CreateObject("WScript.Shell")
' Execute LANCER_CLINIX.bat in completely hidden mode (0), and do not wait for it to finish (False)
WshShell.Run chr(34) & CreateObject("Scripting.FileSystemObject").GetParentFolderName(WScript.ScriptFullName) & "\LANCER_CLINIX.bat" & Chr(34), 0, False
