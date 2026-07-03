const { app, BrowserWindow, ipcMain } = require("electron");
const path = require("path");
const os = require("os");
const fs = require("fs");
const { spawn } = require("child_process");

const START_URL = process.env.ELECTRON_START_URL;

function createWindow() {
  const win = new BrowserWindow({
    width: 1180,
    height: 820,
    minWidth: 900,
    minHeight: 640,
    title: "装了吗 · 今天你装了吗？",
    backgroundColor: "#0f172a",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  if (START_URL) {
    win.loadURL(START_URL);
  } else {
    win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
}

app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

// 返回当前平台：windows / macos / linux
ipcMain.handle("get-platform", () => {
  const p = process.platform;
  if (p === "win32") return "windows";
  if (p === "darwin") return "macos";
  return "linux";
});

/**
 * 在本地执行安装脚本，实时通过 webContents 回传日志。
 * Windows 使用 PowerShell，macOS/Linux 使用 bash。
 */
ipcMain.handle("run-script", async (event, script) => {
  const isWin = process.platform === "win32";
  const tmpDir = os.tmpdir();
  const scriptPath = path.join(
    tmpDir,
    `zhuanglema-install-${Date.now()}.${isWin ? "ps1" : "sh"}`
  );

  fs.writeFileSync(scriptPath, script, { encoding: "utf-8" });

  const sender = event.sender;
  const send = (channel, data) => {
    if (!sender.isDestroyed()) sender.send(channel, data);
  };

  return new Promise((resolve) => {
    let child;
    try {
      if (isWin) {
        child = spawn(
          "powershell.exe",
          [
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            scriptPath,
          ],
          { windowsHide: true }
        );
      } else {
        fs.chmodSync(scriptPath, 0o755);
        child = spawn("bash", [scriptPath]);
      }
    } catch (err) {
      send("script-log", { type: "stderr", data: `启动脚本失败：${err.message}\n` });
      resolve({ code: -1, error: err.message });
      return;
    }

    send("script-log", { type: "info", data: `开始执行安装脚本...\n脚本路径：${scriptPath}\n\n` });

    child.stdout.on("data", (d) =>
      send("script-log", { type: "stdout", data: d.toString() })
    );
    child.stderr.on("data", (d) =>
      send("script-log", { type: "stderr", data: d.toString() })
    );
    child.on("close", (code) => {
      send("script-log", {
        type: code === 0 ? "success" : "error",
        data: `\n脚本执行结束，退出码：${code}\n`,
      });
      try {
        fs.unlinkSync(scriptPath);
      } catch (_) {}
      resolve({ code });
    });
    child.on("error", (err) => {
      send("script-log", { type: "stderr", data: `执行错误：${err.message}\n` });
      resolve({ code: -1, error: err.message });
    });
  });
});
