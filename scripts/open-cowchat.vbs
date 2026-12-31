Option Explicit
Dim shell, fs, root, q, req, i
Set shell = CreateObject("WScript.Shell")
Set fs = CreateObject("Scripting.FileSystemObject")
root = fs.GetParentFolderName(fs.GetParentFolderName(WScript.ScriptFullName))
q = Chr(34)
shell.CurrentDirectory = root & "\server"
shell.Environment("Process")("HOST") = "127.0.0.1"
shell.Environment("Process")("PORT") = "4310"
Function Ready()
  On Error Resume Next
  Ready = False
  Set req = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  req.setTimeouts 500,500,500,1000
  req.open "GET", "http://127.0.0.1:4310/api/auth/status", False
  req.send
  If Err.Number = 0 Then Ready = (req.status = 200)
End Function
If Not Ready() Then shell.Run "node.exe dist/index.js", 0, False
For i = 1 To 20
  If Ready() Then
    shell.Run "http://127.0.0.1:4310/", 1, False
    WScript.Quit 0
  End If
  WScript.Sleep 300
Next
MsgBox "CowChat could not start."
