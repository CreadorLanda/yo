using System;
using System.Diagnostics;
using System.Linq;
using System.Text;

namespace Zwo.Editor
{
    /// <summary><c>zwo</c>, the command line, wherever Node is on this computer. It does not hold the editor back.</summary>
    internal sealed class Cli
    {
        private readonly StringBuilder said = new StringBuilder();
        private readonly Process process;

        /// <summary>All that it wrote until now.</summary>
        public string Said
        {
            get
            {
                lock (said) return said.ToString();
            }
        }

        public bool IsRunning => process != null && !process.HasExited;
        /// <summary>How it ended. 127 when there is no such program.</summary>
        public int Code => process == null ? 127 : process.HasExited ? process.ExitCode : 0;

        public Cli(params string[] words)
        {
            // For whoever works on the command line itself.
            var command = Environment.GetEnvironmentVariable("ZWO_COMMAND") ?? "npx --yes zwo";
            var windows = Environment.OSVersion.Platform == PlatformID.Win32NT;
            // Through the shell of the person: an editor that was opened with a click knows nothing of where Node was installed.
            var start = windows
                ? new ProcessStartInfo("cmd.exe", $"/d /c {command} {string.Join(" ", words.Select(it => $"\"{it}\""))}")
                : new ProcessStartInfo(Environment.GetEnvironmentVariable("SHELL") ?? "/bin/sh", Quoted($"exec {command} {string.Join(" ", words.Select(it => $"'{it.Replace("'", "'\\''")}'"))}"));
            start.UseShellExecute = false;
            start.CreateNoWindow = true;
            start.RedirectStandardOutput = start.RedirectStandardError = true;
            process = new Process { StartInfo = start };
            process.OutputDataReceived += (_, line) => Add(line.Data);
            // What the shell of the person says as it opens is nobody's answer.
            process.ErrorDataReceived += (_, line) => { };
            try
            {
                process.Start();
                process.BeginOutputReadLine();
                process.BeginErrorReadLine();
            }
            catch (System.ComponentModel.Win32Exception)
            {
                process = null;
            }
        }

        private static string Quoted(string command) => $"-ilc \"{command.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("$", "\\$").Replace("`", "\\`")}\"";

        private void Add(string line)
        {
            if (line == null) return;
            lock (said) said.Append(line).Append('\n');
        }

        /// <summary>Ends it, with what it began: npx is a program that runs another one that runs zwo.</summary>
        public void Stop()
        {
            if (!IsRunning) return;
            var end = Environment.OSVersion.Platform == PlatformID.Win32NT
                ? new ProcessStartInfo("taskkill", $"/T /F /PID {process.Id}")
                : new ProcessStartInfo("/bin/sh", Quoted($"end() {{ for it in $(pgrep -P $1); do end $it; done; kill $1 2>/dev/null; }}; end {process.Id}").Replace("-ilc", "-c"));
            end.UseShellExecute = false;
            end.CreateNoWindow = true;
            Process.Start(end)?.WaitForExit(3000);
        }
    }
}
