import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { JSDOM } from "jsdom";

const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
const { document } = new JSDOM(html).window;
const classicScripts = [...document.querySelectorAll('script[src]:not([type="module"])')];

test("the static app does not load ES modules as classic scripts", async () => {
    for (const script of classicScripts) {
        const source = await readFile(new URL(`../${script.getAttribute("src")}`, import.meta.url), "utf8");
        assert.doesNotMatch(
            source,
            /^\s*import\s+(?=[\w*{'""])/m,
            `${script.getAttribute("src")} contains static imports and must be loaded as a module`,
        );
    }
});
