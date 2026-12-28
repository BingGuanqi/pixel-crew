import test from "node:test";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import {
  mkdtempSync,
  rmSync,
  existsSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";

test(
  "Pack, install outside the source tree and reopen an approved job",
  { timeout: 60000 },
  async (t) => {
    const home = mkdtempSync(join(tmpdir(), "crew install "));
    t.after(() => rmSync(home, { recursive: true, force: true }));
    const npm = (...args) =>
      execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
        encoding: "utf8",
        timeout: 25000,
      });
    const [pkg] = JSON.parse(
      npm("pack", "--ignore-scripts", "--json", "--pack-destination", home),
    );
    for (const { path } of pkg.files)
      assert.match(
        path,
        /^(LICENSE|README(\.zh-CN)?\.md|package\.json|[a-z]+\.mjs|public\/[\w.-]+\.(css|html|js)|skills\/crew-audit\/(SKILL.md|tools.mjs))$/,
      );
    npm(
      "install",
      "--prefix",
      home,
      "--ignore-scripts",
      "--no-audit",
      "--no-fund",
      "--prefer-offline",
      join(home, pkg.filename),
    );
    const bin = join(home, "node_modules", "pixel-crew", "cli.mjs");
    const options = {
      cwd: home,
      env: { HOME: home, USERPROFILE: home, PATH: process.env.PATH },
    };
    assert.match(
      execFileSync(process.execPath, [bin, "--help"], options).toString(),
      /--project/,
    );
    const data = join(home, ".pixel-crew");
    assert(!existsSync(data));
    const port = String(31000 + (process.pid % 5000));
    const url = "http://127.0.0.1:" + port;
    async function start(...args) {
      const child = spawn(process.execPath, [bin, "--port", port, ...args], {
        ...options,
        stdio: ["ignore", "pipe", "inherit"],
      });
      const stop = async () => {
        if (child.exitCode === null && !child.signalCode) {
          const done = once(child, "exit");
          child.kill();
          await done;
        }
      };
      t.after(stop);
      const [line] = await once(child.stdout, "data");
      assert(line.toString().includes(url));
      return stop;
    }
    const stop = await start();
    const b = await chromium.launch();
    t.after(() => b.close());
    const p = await b.newPage({ locale: "en-US" });
    p.setDefaultTimeout(8000);
    await p.goto(url);
    assert.match(await (await fetch(url + "/icons/users.svg")).text(), /<svg/);
    await p.click("#current [data-a=flowdaily]");
    await p.click("[data-a=rundaily]");
    await p.click("[data-a=accept]");
    await p.waitForSelector("dialog", { state: "hidden" });
    await p.close();
    await stop();
    assert(existsSync(join(data, "jobs.json")));
    mkdirSync(join(home, "my project"));
    writeFileSync(
      join(home, "my project", "package.json"),
      JSON.stringify({ name: "another-project", version: "2.1.0" }),
    );
    await start("--project", "my project");
    const { jobs } = await (await fetch(url + "/api")).json();
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].status, "complete");
    assert.match(jobs[0].review.result, /pixel-crew/);
    let snapshot;
    for (let i = 0; i < 80; i++) {
      snapshot = await (await fetch(url + "/snapshot")).json();
      if (snapshot.time) break;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.match(snapshot.items[0].title, /another-project/);
  },
);
