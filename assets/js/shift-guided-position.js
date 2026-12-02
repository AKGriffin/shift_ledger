(function exposeShiftGuidedPosition(global) {
    function currentIndex(steps, current) {
        let index = current.review
            ? steps.length
            : current.element ? steps.indexOf(current.element) : current.index;
        if (index < 0 || index > steps.length) {
            index = Math.min(current.index, steps.length);
        }
        return index;
    }

    function restore(steps, saved, detailsVisible) {
        const savedIndex = steps.findIndex((step) => step.id === saved.id);
        const index = savedIndex >= 0 ? savedIndex : Math.min(saved.index, steps.length);
        return saved.review && detailsVisible
            ? { element: null, index: steps.length, review: true }
            : { element: steps[index] || null, index };
    }

    global.ShiftGuidedPosition = Object.freeze({ currentIndex, restore });
})(globalThis);
