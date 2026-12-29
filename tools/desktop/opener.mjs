// Preload only in launcher tests. Capture the OS handoff without opening
// the developer's browser, then exercise the manual fallback.
import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
import { EventEmitter } from "node:events";

childProcess.spawn = (command, args) => {
  const url = "http://127.0.0.1:" + process.env.PORT;
  const expected = {
    win32: ["cmd.exe", "/d", "/c", "start", '""', url],
    darwin: ["open", url],
    linux: ["xdg-open", url],
  };
  assert.deepEqual([command, ...args], expected[process.platform]);
  const child = new EventEmitter();
  child.unref = () => {};
  process.nextTick(() => {
    child.emit("error", new Error("No desktop"));
    child.emit("close", -2);
  });
  return child;
};
syncBuiltinESMExports();
