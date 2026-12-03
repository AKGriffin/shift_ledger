import assert from "node:assert/strict";
import test from "node:test";
import "../assets/js/shift-guided-position.js";

const { currentIndex, restore } = globalThis.ShiftGuidedPosition;
const date = { id: "date" };
const breakQuestion = { id: "break" };
const notes = { id: "notes" };

test("tracks the current element when the visible steps change", () => {
    const current = { element: notes, index: 1 };
    assert.equal(currentIndex([date, breakQuestion, notes], current), 2);
    assert.equal(currentIndex([date, notes], current), 1);
    assert.equal(currentIndex([date, breakQuestion], current), 1);
    assert.deepEqual(current, { element: notes, index: 1 });
});

test("uses a bounded saved index or review position when the current element is unavailable", () => {
    assert.equal(currentIndex([date], { element: notes, index: 4 }), 1);
    assert.equal(currentIndex([date, notes], { element: null, index: 1 }), 1);
    assert.equal(currentIndex([date, notes], { element: date, index: 0, review: true }), 2);
});

test("restores a saved step by id, falling back to its index when unavailable", () => {
    const steps = [date, breakQuestion, notes];
    assert.deepEqual(restore(steps, { id: "notes", index: 0, review: false }, true),
        { element: notes, index: 2 });
    assert.deepEqual(restore(steps, { id: "missing", index: 1, review: false }, true),
        { element: breakQuestion, index: 1 });
    assert.deepEqual(restore(steps, { id: "missing", index: 9, review: false }, true),
        { element: null, index: 3 });
});

test("restores review only after details are available", () => {
    const saved = { id: "date", index: 0, review: true };
    assert.deepEqual(restore([date, notes], saved, true), { element: null, index: 2, review: true });
    assert.deepEqual(restore([date, notes], saved, false), { element: date, index: 0 });
    assert.deepEqual(saved, { id: "date", index: 0, review: true });
});
