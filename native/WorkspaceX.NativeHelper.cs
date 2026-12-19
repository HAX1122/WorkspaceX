using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Web.Script.Serialization;
using Microsoft.Win32;

namespace WorkspaceXNativeHelper
{
    internal static class NativeMethods
    {
        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern bool SetProcessDpiAwarenessContext(IntPtr dpiFlag);

        public static readonly IntPtr DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = new IntPtr(-4);

        [DllImport("user32.dll")]
        public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern bool IsWindowVisible(IntPtr hWnd);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

        [DllImport("user32.dll")]
        public static extern int GetWindowTextLength(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

        [DllImport("user32.dll")]
        public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [DllImport("user32.dll")]
        public static extern bool GetWindowPlacement(IntPtr hWnd, ref WINDOWPLACEMENT lpwndpl);

        [DllImport("user32.dll")]
        public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

        [DllImport("user32.dll")]
        public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

        [DllImport("user32.dll")]
        public static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern IntPtr SendMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern bool PostMessage(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern int GetWindowLong(IntPtr hWnd, int nIndex);

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern IntPtr OpenProcess(uint processAccess, bool bInheritHandle, uint processId);

        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        public static extern bool QueryFullProcessImageName(IntPtr hProcess, int dwFlags, StringBuilder lpExeName, ref int lpdwSize);

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool CloseHandle(IntPtr hObject);

        public const int GWL_EXSTYLE = -20;
        public const int WS_EX_TOOLWINDOW = 0x00000080;
        public const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
        public const uint SWP_NOZORDER = 0x0004;
        public const uint SWP_SHOWWINDOW = 0x0040;
        public const int SW_RESTORE = 9;
        public const int SW_MAXIMIZE = 3;
        public const int SW_MINIMIZE = 6;
        public const int SW_SHOWNORMAL = 1;
        public const uint WM_CLOSE = 0x0010;

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT
        {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct POINT
        {
            public int X;
            public int Y;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct WINDOWPLACEMENT
        {
            public int length;
            public int flags;
            public int showCmd;
            public POINT ptMinPosition;
            public POINT ptMaxPosition;
            public RECT rcNormalPosition;
        }
    }

    internal class Program
    {
        private static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 32 * 1024 * 1024 };

        static int Main(string[] args)
        {
            Console.OutputEncoding = Encoding.UTF8;
            Console.InputEncoding = Encoding.UTF8;
            try
            {
                NativeMethods.SetProcessDpiAwarenessContext(NativeMethods.DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
            }
            catch { }

            if (args.Length == 0)
            {
                WriteJson(new { ok = false, error = "Missing command" });
                return 1;
            }

            try
            {
                string cmd = args[0].ToLowerInvariant();
                switch (cmd)
                {
                    case "list-windows":
                        WriteJson(new { ok = true, data = ListOpenWindows() });
                        return 0;
                    case "set-window":
                        return HandleSetWindow(args);
                    case "focus-process":
                        return HandleFocusProcess(args);
                    case "close-pid":
                        return HandleClosePid(args);
                    case "extract-icon":
                        return HandleExtractIcon(args);
                    case "installed-apps":
                        WriteJson(new { ok = true, data = ListInstalledApps() });
                        return 0;
                    case "wifi-ssid":
                        WriteJson(new { ok = true, data = GetWifiSsid() });
                        return 0;
                    case "dpapi-protect":
                        return HandleDpapiProtect();
                    case "dpapi-unprotect":
                        return HandleDpapiUnprotect();
                    default:
                        WriteJson(new { ok = false, error = "Unknown command: " + cmd });
                        return 1;
                }
            }
            catch (Exception ex)
            {
                WriteJson(new { ok = false, error = ex.Message });
                return 1;
            }
        }

        private static void WriteJson(object obj)
        {
            Console.WriteLine(Json.Serialize(obj));
        }

        private static string GetExePathForPid(uint pid)
        {
            IntPtr hProcess = NativeMethods.OpenProcess(NativeMethods.PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
            if (hProcess == IntPtr.Zero) return "";
            try
            {
                var sb = new StringBuilder(1024);
                int len = sb.Capacity;
                if (NativeMethods.QueryFullProcessImageName(hProcess, 0, sb, ref len))
                {
                    return sb.ToString();
                }
                return "";
            }
            finally
            {
                NativeMethods.CloseHandle(hProcess);
            }
        }

        private static string ExtractIconBase64(string filePath)
        {
            if (string.IsNullOrWhiteSpace(filePath) || !File.Exists(filePath)) return null;
            try
            {
                using (Icon icon = Icon.ExtractAssociatedIcon(filePath))
                {
                    if (icon == null) return null;
                    using (Bitmap bmp = icon.ToBitmap())
                    using (var ms = new MemoryStream())
                    {
                        bmp.Save(ms, ImageFormat.Png);
                        return "data:image/png;base64," + Convert.ToBase64String(ms.ToArray());
                    }
                }
            }
            catch
            {
                return null;
            }
        }

        private static List<object> ListOpenWindows()
        {
            var results = new List<object>();
            var selfPid = (uint)Process.GetCurrentProcess().Id;
            var ignoredProcesses = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "TextInputHost", "ApplicationFrameHost", "SystemSettings", "ShellExperienceHost",
                "StartMenuExperienceHost", "SearchHost", "LockApp", "NVIDIA Overlay", "WorkspaceX"
            };
            var browsers = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
            {
                "chrome", "msedge", "brave", "firefox", "opera", "vivaldi", "arc"
            };
            var iconCache = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);

            NativeMethods.EnumWindows((hWnd, lParam) =>
            {
                if (!NativeMethods.IsWindowVisible(hWnd)) return true;
                int exStyle = NativeMethods.GetWindowLong(hWnd, NativeMethods.GWL_EXSTYLE);
                if ((exStyle & NativeMethods.WS_EX_TOOLWINDOW) != 0) return true;

                int len = NativeMethods.GetWindowTextLength(hWnd);
                if (len <= 0) return true;

                var titleSb = new StringBuilder(len + 1);
                NativeMethods.GetWindowText(hWnd, titleSb, titleSb.Capacity);
                string title = titleSb.ToString().Trim();
                if (string.IsNullOrEmpty(title)) return true;

                uint pid;
                NativeMethods.GetWindowThreadProcessId(hWnd, out pid);
                if (pid == 0 || pid == selfPid) return true;

                string exePath = GetExePathForPid(pid);
                if (string.IsNullOrEmpty(exePath)) return true;

                string procName = Path.GetFileNameWithoutExtension(exePath);
                if (ignoredProcesses.Contains(procName)) return true;

                NativeMethods.RECT rect;
                if (!NativeMethods.GetWindowRect(hWnd, out rect)) return true;
                int width = rect.Right - rect.Left;
                int height = rect.Bottom - rect.Top;
                if (width < 80 || height < 50) return true;

                var placement = new NativeMethods.WINDOWPLACEMENT();
                placement.length = Marshal.SizeOf(typeof(NativeMethods.WINDOWPLACEMENT));
                NativeMethods.GetWindowPlacement(hWnd, ref placement);

                string state = "normal";
                if (placement.showCmd == NativeMethods.SW_MAXIMIZE) state = "maximized";
                else if (placement.showCmd == NativeMethods.SW_MINIMIZE) state = "minimized";

                string iconData;
                if (!iconCache.TryGetValue(exePath, out iconData))
                {
                    iconData = ExtractIconBase64(exePath);
                    iconCache[exePath] = iconData;
                }

                results.Add(new
                {
                    hwnd = hWnd.ToInt64(),
                    pid = (int)pid,
                    title = title,
                    processName = procName,
                    exePath = exePath,
                    iconDataUrl = iconData,
                    bounds = new { x = rect.Left, y = rect.Top, width = width, height = height },
                    state = state,
                    isBrowser = browsers.Contains(procName)
                });
                return true;
            }, IntPtr.Zero);

            return results;
        }

        private static int HandleSetWindow(string[] args)
        {
            // set-window <pidOrHwndMode: pid|hwnd> <id> <x> <y> <w> <h> <state>
            if (args.Length < 8)
            {
                WriteJson(new { ok = false, error = "Usage: set-window <pid|hwnd> <id> <x> <y> <w> <h> <state>" });
                return 1;
            }
            string mode = args[1];
            long targetId = long.Parse(args[2]);
            int x = int.Parse(args[3]);
            int y = int.Parse(args[4]);
            int w = int.Parse(args[5]);
            int h = int.Parse(args[6]);
            string state = args[7].ToLowerInvariant();

            IntPtr targetHwnd = IntPtr.Zero;
            if (mode == "hwnd")
            {
                targetHwnd = new IntPtr(targetId);
            }
            else
            {
                NativeMethods.EnumWindows((hWnd, lParam) =>
                {
                    if (!NativeMethods.IsWindowVisible(hWnd)) return true;
                    uint pid;
                    NativeMethods.GetWindowThreadProcessId(hWnd, out pid);
                    if (pid == (uint)targetId && NativeMethods.GetWindowTextLength(hWnd) > 0)
                    {
                        targetHwnd = hWnd;
                        return false;
                    }
                    return true;
                }, IntPtr.Zero);
            }

            if (targetHwnd == IntPtr.Zero)
            {
                WriteJson(new { ok = false, error = "Window not found" });
                return 0;
            }

            NativeMethods.ShowWindow(targetHwnd, NativeMethods.SW_RESTORE);
            NativeMethods.SetWindowPos(targetHwnd, IntPtr.Zero, x, y, Math.Max(200, w), Math.Max(150, h), NativeMethods.SWP_NOZORDER | NativeMethods.SWP_SHOWWINDOW);
            if (state == "maximized") NativeMethods.ShowWindow(targetHwnd, NativeMethods.SW_MAXIMIZE);
            else if (state == "minimized") NativeMethods.ShowWindow(targetHwnd, NativeMethods.SW_MINIMIZE);
            else NativeMethods.SetForegroundWindow(targetHwnd);

            WriteJson(new { ok = true, hwnd = targetHwnd.ToInt64() });
            return 0;
        }

        private static int HandleFocusProcess(string[] args)
        {
            if (args.Length < 2)
            {
                WriteJson(new { ok = false, error = "Missing exePath" });
                return 1;
            }
            string targetExe = Path.GetFullPath(args[1]);
            IntPtr foundHwnd = IntPtr.Zero;
            int foundPid = 0;

            NativeMethods.EnumWindows((hWnd, lParam) =>
            {
                if (!NativeMethods.IsWindowVisible(hWnd)) return true;
                uint pid;
                NativeMethods.GetWindowThreadProcessId(hWnd, out pid);
                if (pid == 0) return true;
                string exe = GetExePathForPid(pid);
                if (!string.IsNullOrEmpty(exe) && string.Equals(Path.GetFullPath(exe), targetExe, StringComparison.OrdinalIgnoreCase))
                {
                    if (NativeMethods.GetWindowTextLength(hWnd) > 0)
                    {
                        foundHwnd = hWnd;
                        foundPid = (int)pid;
                        return false;
                    }
                }
                return true;
            }, IntPtr.Zero);

            if (foundHwnd != IntPtr.Zero)
            {
                NativeMethods.ShowWindow(foundHwnd, NativeMethods.SW_RESTORE);
                NativeMethods.SetForegroundWindow(foundHwnd);
                WriteJson(new { ok = true, found = true, pid = foundPid, hwnd = foundHwnd.ToInt64() });
            }
            else
            {
                WriteJson(new { ok = true, found = false });
            }
            return 0;
        }

        private static int HandleClosePid(string[] args)
        {
            if (args.Length < 2)
            {
                WriteJson(new { ok = false, error = "Missing pid" });
                return 1;
            }
            int pid = int.Parse(args[1]);
            bool posted = false;
            NativeMethods.EnumWindows((hWnd, lParam) =>
            {
                uint wpid;
                NativeMethods.GetWindowThreadProcessId(hWnd, out wpid);
                if ((int)wpid == pid && NativeMethods.IsWindowVisible(hWnd))
                {
                    NativeMethods.PostMessage(hWnd, NativeMethods.WM_CLOSE, IntPtr.Zero, IntPtr.Zero);
                    posted = true;
                }
                return true;
            }, IntPtr.Zero);

            WriteJson(new { ok = true, closedGracefully = posted });
            return 0;
        }

        private static int HandleExtractIcon(string[] args)
        {
            if (args.Length < 2)
            {
                WriteJson(new { ok = false, error = "Missing filePath" });
                return 1;
            }
            string dataUrl = ExtractIconBase64(args[1]);
            WriteJson(new { ok = true, iconDataUrl = dataUrl });
            return 0;
        }

        private static List<object> ListInstalledApps()
        {
            var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            var apps = new List<object>();

            // Scan Start Menu .lnk shortcuts & Registry Uninstall DisplayIcon/InstallLocation
            string[] roots = new[]
            {
                Environment.GetFolderPath(Environment.SpecialFolder.CommonStartMenu),
                Environment.GetFolderPath(Environment.SpecialFolder.StartMenu)
            };

            Type shellType = Type.GetTypeFromProgID("WScript.Shell");
            dynamic shell = shellType != null ? Activator.CreateInstance(shellType) : null;

            foreach (var root in roots)
            {
                if (string.IsNullOrEmpty(root) || !Directory.Exists(root)) continue;
                string programsDir = Path.Combine(root, "Programs");
                if (!Directory.Exists(programsDir)) continue;

                foreach (var lnk in Directory.EnumerateFiles(programsDir, "*.lnk", SearchOption.AllDirectories))
                {
                    try
                    {
                        string name = Path.GetFileNameWithoutExtension(lnk);
                        if (name.IndexOf("Uninstall", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                        if (name.IndexOf("Help", StringComparison.OrdinalIgnoreCase) >= 0) continue;
                        if (name.IndexOf("ReadMe", StringComparison.OrdinalIgnoreCase) >= 0) continue;

                        string target = lnk;
                        string arguments = "";
                        if (shell != null)
                        {
                            var sc = shell.CreateShortcut(lnk);
                            string resolved = sc.TargetPath;
                            arguments = sc.Arguments ?? "";
                            if (!string.IsNullOrWhiteSpace(resolved) && resolved.EndsWith(".exe", StringComparison.OrdinalIgnoreCase) && File.Exists(resolved))
                            {
                                target = resolved;
                            }
                        }

                        if (!target.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) continue;
                        string key = target.ToLowerInvariant();
                        if (seen.Contains(key)) continue;
                        seen.Add(key);

                        apps.Add(new
                        {
                            name = name,
                            target = target,
                            arguments = arguments,
                            source = "start_menu",
                            iconDataUrl = ExtractIconBase64(target)
                        });
                        if (apps.Count >= 180) break;
                    }
                    catch { }
                }
            }

            // Also discover Microsoft Store (UWP / MSIX) apps via PowerShell Get-StartApps
            try
            {
                var psi = new ProcessStartInfo(
                    "powershell.exe",
                    "-NoProfile -NonInteractive -Command \"Get-StartApps | Where-Object { $_.AppID -like '*!*' } | Select-Object Name, AppID | ConvertTo-Json -Compress\""
                )
                {
                    RedirectStandardOutput = true,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    StandardOutputEncoding = Encoding.UTF8
                };
                using (var p = Process.Start(psi))
                {
                    string jsonOut = p.StandardOutput.ReadToEnd();
                    p.WaitForExit(5000);
                    if (!string.IsNullOrWhiteSpace(jsonOut))
                    {
                        var parsed = Json.DeserializeObject(jsonOut);
                        var items = (parsed as object[]) ?? new[] { parsed };
                        int uwpCount = 0;
                        foreach (var obj in items)
                        {
                            var dict = obj as Dictionary<string, object>;
                            if (dict == null) continue;
                            string uName = dict.ContainsKey("Name") && dict["Name"] != null ? dict["Name"].ToString().Trim() : "";
                            string appId = dict.ContainsKey("AppID") && dict["AppID"] != null ? dict["AppID"].ToString().Trim() : "";
                            if (string.IsNullOrEmpty(uName) || string.IsNullOrEmpty(appId)) continue;
                            string uwpTarget = "uwp://" + appId;
                            if (seen.Contains(uwpTarget.ToLowerInvariant()) || seen.Contains(uName.ToLowerInvariant())) continue;
                            seen.Add(uwpTarget.ToLowerInvariant());
                            seen.Add(uName.ToLowerInvariant());
                            apps.Add(new
                            {
                                name = uName,
                                target = uwpTarget,
                                arguments = "",
                                source = "uwp_store",
                                iconDataUrl = (string)null
                            });
                            uwpCount++;
                            if (uwpCount >= 90) break;
                        }
                    }
                }
            }
            catch { }

            apps.Sort((a, b) => string.Compare(((dynamic)a).name, ((dynamic)b).name, StringComparison.OrdinalIgnoreCase));
            return apps;
        }

        private static string GetWifiSsid()
        {
            try
            {
                var psi = new ProcessStartInfo("netsh", "wlan show interfaces")
                {
                    RedirectStandardOutput = true,
                    UseShellExecute = false,
                    CreateNoWindow = true,
                    StandardOutputEncoding = Encoding.UTF8
                };
                using (var p = Process.Start(psi))
                {
                    string output = p.StandardOutput.ReadToEnd();
                    p.WaitForExit(2000);
                    foreach (var line in output.Split(new[] { '\r', '\n' }, StringSplitOptions.RemoveEmptyEntries))
                    {
                        string trimmed = line.Trim();
                        if (trimmed.StartsWith("SSID", StringComparison.OrdinalIgnoreCase) &&
                            !trimmed.StartsWith("BSSID", StringComparison.OrdinalIgnoreCase))
                        {
                            int idx = trimmed.IndexOf(':');
                            if (idx > 0) return trimmed.Substring(idx + 1).Trim();
                        }
                    }
                }
            }
            catch { }
            return "";
        }

        private static int HandleDpapiProtect()
        {
            string plain = Console.In.ReadToEnd();
            byte[] data = Encoding.UTF8.GetBytes(plain);
            byte[] encrypted = ProtectedData.Protect(data, null, DataProtectionScope.CurrentUser);
            WriteJson(new { ok = true, data = Convert.ToBase64String(encrypted) });
            return 0;
        }

        private static int HandleDpapiUnprotect()
        {
            string b64 = Console.In.ReadToEnd().Trim();
            byte[] encrypted = Convert.FromBase64String(b64);
            byte[] data = ProtectedData.Unprotect(encrypted, null, DataProtectionScope.CurrentUser);
            WriteJson(new { ok = true, data = Encoding.UTF8.GetString(data) });
            return 0;
        }
    }
}
