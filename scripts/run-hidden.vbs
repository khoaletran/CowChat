Option Explicit
Dim shell, q, node, root, command
Set shell = CreateObject("WScript.Shell")
q = Chr(34)
node = WScript.Arguments(0)
root = WScript.Arguments(1)
command = q & node & q & " --env-file=" & q & root & "\bridge\.env" & q & " " & q & root & "\bridge\dist\index.js" & q
WScript.Quit shell.Run(command, 0, True)
