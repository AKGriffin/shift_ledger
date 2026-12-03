import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-form-history.js";

const { create } = globalThis.ShiftFormHistory;

function snapshot({ values = [], notes = [], reportIds = [], workedPeriodIds = [], label } = {}) {
    return { values, notes, reportIds, workedPeriodIds, label };
}

test("records and steps through form changes with the corresponding undo and redo labels", () => {
    const history = create();
    const original = snapshot({ values: ["first"] });
    const notes = snapshot({ values: ["first"], notes: ["Note"], label: "Notes" });
    const report = snapshot({ values: ["first"], notes: ["Note"], reportIds: ["r1"], label: "Report" });
    assert.equal(history.record(original), false);
    assert.equal(history.record(notes), true);
    assert.equal(history.record(report), true);
    assert.deepEqual(history.step(-1), { snapshot: notes, label: "Report" });
    assert.deepEqual(history.step(-1), { snapshot: original, label: "Notes" });
    assert.equal(history.step(-1), null);
    assert.deepEqual(history.step(1), { snapshot: notes, label: "Notes" });
    assert.deepEqual(history.step(1), { snapshot: report, label: "Report" });
    assert.equal(history.step(1), null);
});

test("ignores label-only changes and preserves redo until the form content changes", () => {
    const history = create();
    const first = snapshot({ values: ["a"] });
    const second = snapshot({ values: ["b"], label: "Job" });
    history.record(first);
    history.record(second);
    history.step(-1);
    assert.equal(history.record(snapshot({ values: ["a"], label: "Different label" })), false);
    assert.equal(history.canRedo, true);
    assert.deepEqual(history.step(1), { snapshot: second, label: "Job" });
    history.step(-1);
    assert.equal(history.record(snapshot({ values: ["a"], workedPeriodIds: ["period-1"], label: "Period" })), true);
    assert.equal(history.canRedo, false);
    assert.equal(history.step(1), null);
});

test("reset clears history and long edit sessions retain every snapshot", () => {
    const history = create();
    history.record(snapshot({ values: [0] }));
    for (let i = 1; i <= 105; i += 1) {
        history.record(snapshot({ values: [i], label: `Change ${i}` }));
    }
    for (let i = 105; i > 0; i -= 1) {
        assert.equal(history.step(-1).snapshot.values[0], i - 1);
    }
    assert.equal(history.canUndo, false);
    assert.equal(history.canRedo, true);
    history.reset();
    assert.equal(history.current, null);
    assert.equal(history.canUndo, false);
    assert.equal(history.canRedo, false);
    assert.equal(history.step(1), null);
});
