import { createServer } from "node:http";
import { once } from "node:events";
import { ask } from "../lib/inference.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { dispatchPlan } from "../public/dispatch.js";

const team = ["project", "plans", "project", "plans", "project"].map(
  (tool, i) => ({
    id: String(i),
    tools: [tool],
    provider: i === 1 ? "second" : "first",
    model: i === 3 ? "another" : "shared",
  }),
);
function owners(plan) {
  return plan.groups
    .flatMap((g) => g.people)
    .sort((a, b) => a.index - b.index)
    .map((person) => person.receipts.map((r) => r.i));
}
test("Same provider and model share one check, with calls counted by phase", () => {
  const department = dispatchPlan(team.slice(0, 3), true, true);
  assert.deepEqual([department.base, department.extra], [4, 3]);
  assert.deepEqual(
    department.groups.map((g) => [g.provider, g.model, g.base, g.extra]),
    [
      ["first", "shared", 3, 2],
      ["second", "shared", 1, 1],
    ],
  );
  assert.deepEqual(owners(department), [
    [0, 1, 2],
    [0, 1],
    [0, 2],
  ]);
  const five = dispatchPlan(team, false, true);
  assert.deepEqual([five.base, five.extra], [5, 3]);
  assert.deepEqual(
    five.groups.map((g) => [g.base, g.extra]),
    [
      [3, 2],
      [1, 0],
      [1, 1],
    ],
  );
  assert.deepEqual(owners(five), [
    [0],
    [0, 1],
    [0, 1, 2],
    [0, 1, 3],
    [0, 1, 2, 3, 4],
  ]);
});
test("Preview includes the assigned record even for a person with no tools", () => {
  const solo = dispatchPlan([{ ...team[0], tools: [] }], false, true, "id");
  assert.deepEqual([solo.base, solo.extra], [1, 0]);
  assert.deepEqual(solo.groups[0].people[0].receipts, [
    { i: 0, tool: "source" },
  ]);
  assert.deepEqual(owners(dispatchPlan(team, false, false)), [
    [],
    [],
    [],
    [],
    [],
  ]);
});

test("Preview matches receipts in the actual provider requests across stages", async (t) => {
  const requests = [];
  const server = createServer(async (req, res) => {
    let bytes = "";
    for await (const chunk of req) bytes += chunk;
    const body = JSON.parse(bytes);
    requests.push({
      route: req.url,
      model: body.model,
      prompt: body.messages[0].content,
    });
    res.end(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify({ text: "ok" }) } }],
      }),
    );
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => {
    server.closeAllConnections();
    server.close();
  });
  const catalog = {
    providers: new Map(
      ["first", "second"].map((id) => [
        id,
        {
          url: "http://127.0.0.1:" + server.address().port + "/" + id,
          wire: "chat",
          overrides: {},
        },
      ]),
    ),
  };
  for (const [size, department, enabled] of [
    [3, true, true],
    [5, false, true],
    [1, false, false],
  ]) {
    const people = team.slice(0, size).map((a, i) => ({
      ...a,
      skills: [],
      name: "Agent " + i,
      role: "Research",
      instructions: "Use evidence",
    }));
    const plan = dispatchPlan(people, department, enabled);
    const evidence = people.map((a, i) => ({
      i,
      tool: a.tools[0],
      value: "receipt-" + i,
    }));
    const job = {
      team: people,
      department: department ? { name: "QA" } : null,
      useTools: enabled,
    };
    const received = people.map(() => new Set());
    const order = people.map((a, i) => i);
    if (department) order.push(0);
    for (const [phase, i] of order.entries()) {
      job.evidence = evidence.slice(0, phase + 1);
      await ask(job, i, "check", ["text"], {
        catalog,
        signal: AbortSignal.timeout(6000),
      });
      const { route, model, prompt } = requests.at(-1);
      assert.equal(route, "/" + people[i].provider + "/chat/completions");
      assert.equal(model, people[i].model);
      for (const r of evidence)
        if (prompt.includes(r.value)) received[i].add(r.i);
    }
    assert.deepEqual(
      received.map((ids) => [...ids].sort()),
      owners(plan),
    );
  }
});
